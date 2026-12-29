import { beforeEach, describe, expect, it, vi } from 'vitest';
import { textOf } from '~tests/stubs/renderedEmail';

import { CaptchaVerdict } from '~/lib/captcha/verifyCaptcha';
import { hashOf } from '~/lib/crypto/hashOf';
import { EmailKind } from '~/lib/email/EmailKind';
import type { EmailMessage } from '~/lib/email/message';
import { errorText } from '~/lib/i18n/ErrorText';
import { contactRouter } from '~/server/api/routers/contact';
import { createCallerFactory } from '~/server/api/trpc';

interface RateLimitRequest {
    readonly bucket: string;
    readonly key: string;
}

const mocks = vi.hoisted(() => ({
    captureError: vi.fn(),
    fullMailKinds: vi.fn<() => Promise<readonly string[]>>(),
    isWithinRateLimit: vi.fn<(request: RateLimitRequest) => Promise<boolean>>(),
    keepMail: vi.fn<(db: unknown, message: EmailMessage) => Promise<boolean>>(),
}));

vi.mock('~/environment', () => ({ environment: { NODE_ENV: 'test' } }));
vi.mock('~/server/db', () => ({ db: {} }));
vi.mock('~/lib/auth/server', () => ({
    auth: { api: { getSession: vi.fn() } },
}));
vi.mock('~/lib/email', async () => ({
    ...(await import('~/lib/email/messages/contact-form')),
    fullMailKinds: mocks.fullMailKinds,
    keepMail: mocks.keepMail,
}));
vi.mock('~/lib/observability/logger', () => ({
    captureError: mocks.captureError,
}));
vi.mock('~/lib/observability/rate-limit', () => ({
    isWithinRateLimit: mocks.isWithinRateLimit,
}));

const verifyCaptcha = vi.hoisted(() => vi.fn());

vi.mock('~/lib/captcha/verifyCaptcha', async (original) => ({
    ...(await original<object>()),
    verifyCaptcha,
}));

const CLIENT_IP = '198.51.100.4';
const HEADERS = { 'x-forwarded-for': CLIENT_IP };
const KEY_COLUMN_LENGTH = 128;
const MESSAGE = {
    email: 'nina@example.com',
    honeypot: '',
    message: 'I have a question about the drawdown rules.',
    name: 'Nina de Vries',
};

function limitedKeys(): Record<string, string> {
    return Object.fromEntries(
        mocks.isWithinRateLimit.mock.calls.map(([{ bucket, key }]) => [
            bucket,
            key,
        ]),
    );
}

function send(
    input: Partial<typeof MESSAGE> & { captcha?: string } = {},
    headers: HeadersInit = HEADERS,
) {
    return createCallerFactory(contactRouter)({
        db: {} as never,
        headers: new Headers(headers),
        session: null,
    }).send({ ...MESSAGE, ...input });
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.isWithinRateLimit.mockResolvedValue(true);
    mocks.fullMailKinds.mockResolvedValue([]);
    mocks.keepMail.mockResolvedValue(true);
    verifyCaptcha.mockResolvedValue(CaptchaVerdict.Passed);
});

describe('contact.send', () => {
    it('mails the message with the address to answer to', async () => {
        await expect(send()).resolves.toEqual({ ok: true });
        expect(mocks.keepMail).toHaveBeenCalledOnce();
        const message = mocks.keepMail.mock.calls[0]?.[1];
        expect(message?.subject).toBe(`Contact form: ${MESSAGE.name}`);
        const text = message === undefined ? '' : await textOf(message);
        expect(text).toContain(MESSAGE.email);
        expect(text).toContain(MESSAGE.message);
        expect(text).toContain(CLIENT_IP);
    });

    it('thanks a bot that fills the hidden field and drops its message', async () => {
        await expect(send({ honeypot: 'https://spam.test' })).resolves.toEqual({
            ok: true,
        });
        expect(mocks.keepMail).not.toHaveBeenCalled();
        expect(mocks.isWithinRateLimit).not.toHaveBeenCalled();
    });

    it.each([
        [CaptchaVerdict.Refused, 'FORBIDDEN'],
        [CaptchaVerdict.Unreachable, 'SERVICE_UNAVAILABLE'],
    ])('takes nothing when the captcha is %s', async (verdict, code) => {
        verifyCaptcha.mockResolvedValue(verdict);

        await expect(send({ captcha: 'token' })).rejects.toMatchObject({
            code,
        });
        expect(verifyCaptcha).toHaveBeenCalledExactlyOnceWith(
            'token',
            'contact',
            expect.any(Headers),
        );
        expect(mocks.keepMail).not.toHaveBeenCalled();
        expect(mocks.isWithinRateLimit).not.toHaveBeenCalled();
    });

    it('keys the address limit on the real client address, not on a forged hop', async () => {
        await send(
            {},
            {
                'x-forwarded-for': `203.0.113.9, ${CLIENT_IP}`,
                'x-real-ip': '203.0.113.9',
            },
        );
        expect(limitedKeys()['contact:ip']).toBe(hashOf(CLIENT_IP));
    });

    it('never stores a forwarded header that is not an address', async () => {
        await send({}, { 'x-forwarded-for': 'x'.repeat(4000) });
        expect(limitedKeys()['contact:ip']?.length).toBeLessThan(
            KEY_COLUMN_LENGTH,
        );
    });

    it('fits the longest valid email address into the key column', async () => {
        const domain = Array.from({ length: 3 }, () => 'd'.repeat(50)).join(
            '.',
        );
        const email = `${'n'.repeat(60)}@${domain}.com`;
        expect(email.length).toBeGreaterThan(KEY_COLUMN_LENGTH);
        await expect(send({ email })).resolves.toEqual({ ok: true });
        const key = limitedKeys()['contact:email'];
        expect(key?.length).toBeLessThanOrEqual(KEY_COLUMN_LENGTH);
        expect(key).not.toContain('@');
    });

    it('counts one address the same in upper and lower case', async () => {
        await send();
        const lower = limitedKeys()['contact:email'];
        await send({ email: MESSAGE.email.toUpperCase() });
        expect(limitedKeys()['contact:email']).toBe(lower);
    });

    it('does not use up the limit of an email address from a blocked client', async () => {
        mocks.isWithinRateLimit.mockImplementation(({ bucket }) =>
            Promise.resolve(bucket !== 'contact:ip'),
        );
        await expect(send()).rejects.toMatchObject({
            code: 'TOO_MANY_REQUESTS',
        });
        expect(Object.keys(limitedKeys())).toEqual(['contact:ip']);
        expect(mocks.keepMail).not.toHaveBeenCalled();
    });

    it.each(['contact:ip', 'contact:ip-day'])(
        'stops one visitor by the limit %s',
        async (full) => {
            mocks.isWithinRateLimit.mockImplementation(({ bucket }) =>
                Promise.resolve(bucket !== full),
            );
            await expect(send()).rejects.toMatchObject({
                code: 'TOO_MANY_REQUESTS',
            });
            expect(mocks.keepMail).not.toHaveBeenCalled();
        },
    );

    it('never stores the address of a visitor as it is', async () => {
        await send();
        expect(JSON.stringify(limitedKeys())).not.toContain(CLIENT_IP);
    });

    it('takes the kept part of a month only for the first messages', async () => {
        mocks.isWithinRateLimit.mockImplementation(({ bucket }) =>
            Promise.resolve(bucket !== 'contact:ip-month'),
        );
        await expect(send()).resolves.toEqual({ ok: true });
        expect(mocks.keepMail.mock.calls[0]?.[1].kind).toBe(
            EmailKind.SpareContact,
        );
    });

    it('says that a message cannot be sent when the month is used up', async () => {
        mocks.fullMailKinds.mockResolvedValue([EmailKind.ContactForm]);
        await expect(send()).rejects.toMatchObject({
            code: 'INTERNAL_SERVER_ERROR',
            message: errorText('contact.sendFailed'),
        });
        expect(mocks.keepMail).not.toHaveBeenCalled();
        expect(mocks.captureError).toHaveBeenCalledOnce();
    });

    it('never says received when the mail was not kept', async () => {
        mocks.keepMail.mockResolvedValue(false);
        await expect(send()).rejects.toMatchObject({
            code: 'TOO_MANY_REQUESTS',
            message: errorText('contact.tooMany'),
        });
    });

    it.each(['rate limit', 'mail'])(
        'hides the reason when the %s fails',
        async (step) => {
            const reason = new Error('insert into "sadranl_rate_limit_bucket"');
            (step === 'mail'
                ? mocks.keepMail
                : mocks.isWithinRateLimit
            ).mockRejectedValue(reason);
            await expect(send()).rejects.toMatchObject({
                code: 'INTERNAL_SERVER_ERROR',
                message: errorText('contact.sendFailed'),
            });
            expect(mocks.captureError).toHaveBeenCalledWith(reason, {
                tag: 'contact.send',
            });
        },
    );

    it.each(['Nina\r\nBcc: all@example.com', 'Nina\0', 'Nina\u{2028}x'])(
        'refuses a name that breaks out of the subject line: %j',
        async (name) => {
            await expect(send({ name })).rejects.toMatchObject({
                code: 'BAD_REQUEST',
            });
            expect(mocks.keepMail).not.toHaveBeenCalled();
        },
    );
});
