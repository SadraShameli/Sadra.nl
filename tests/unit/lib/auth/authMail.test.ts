import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    forgetMailTo,
    isVerifiedAddress,
    keepAuthMail,
    mayGetLink,
    MOST_LINKS_A_MONTH,
} from '~/lib/auth/authMail';
import { EmailLink } from '~/lib/auth/EmailLink';
import {
    authEmailVerificationOptions,
    authMagicLinkOptions,
} from '~/lib/auth/emailLinkOptions';
import { EmailKind } from '~/lib/email/EmailKind';
import { MagicLinkEmail } from '~/lib/email/messages/magic-link';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import { MAIL_RULES } from '~/server/email/rules';

import {
    createFakeDatabase,
    type FakeRow,
    type IssuedQuery,
} from '~tests/unit/server/fakeDatabase';

const state = vi.hoisted(() => ({
    captureError: vi.fn(),
    database: {},
    isWithinRateLimit: vi.fn<
        (request: {
            bucket: string;
            key: string;
            max: number;
            windowMs: number;
        }) => Promise<boolean>
    >(),
    keepMail: vi.fn<() => Promise<boolean>>(),
}));

vi.mock('~/lib/email', () => ({ keepMail: state.keepMail }));
vi.mock('~/lib/observability/logger', () => ({
    captureError: state.captureError,
}));
vi.mock('~/lib/observability/rate-limit', () => ({
    isWithinRateLimit: state.isWithinRateLimit,
}));
vi.mock('~/server/db', () => ({
    db: new Proxy(
        {},
        { get: (_target, key) => Reflect.get(state.database, key) as unknown },
    ),
}));

const EMAIL = 'Member@x.test';
const LINK = 'https://sadra.nl/api/auth/magic-link/verify?token=abc';
const MESSAGE = new MagicLinkEmail(
    textIn(Locale.English, 'email'),
    EMAIL,
    LINK,
    '481920',
);

function answerWith(respond: (query: IssuedQuery) => FakeRow[]) {
    const { database, queries } = createFakeDatabase(respond);
    state.database = database;
    return queries;
}

beforeEach(() => {
    vi.resetAllMocks();
    state.isWithinRateLimit.mockResolvedValue(true);
    state.keepMail.mockResolvedValue(true);
});

describe('mail about an account', () => {
    it('is tried once more when no connection was free, and not otherwise', async () => {
        state.keepMail.mockRejectedValueOnce(
            new Error('timeout exceeded when trying to connect'),
        );
        await keepAuthMail(MESSAGE);
        expect(state.keepMail).toHaveBeenCalledTimes(2);

        state.keepMail.mockRejectedValueOnce(new Error('refused'));
        await expect(keepAuthMail(MESSAGE)).rejects.toThrow('refused');
        expect(state.keepMail).toHaveBeenCalledTimes(3);
    });

    it('says nothing to the visitor when a limit is reached', async () => {
        state.keepMail.mockResolvedValue(false);
        await expect(keepAuthMail(MESSAGE)).resolves.toBeUndefined();
    });

    it.each([
        [true, [{ id: 'user-7' }]],
        [false, []],
    ])('knows whether an address is verified: %s', async (isKnown, rows) => {
        const queries = answerWith(() => rows);
        await expect(isVerifiedAddress(EMAIL)).resolves.toBe(isKnown);
        expect(queries[0]?.params).toEqual(['member@x.test', true, 1]);
    });

    it('counts links per address and kind, without the address itself', async () => {
        await mayGetLink(EmailLink.SignIn, EMAIL);
        await mayGetLink(EmailLink.PasswordReset, EMAIL.toLowerCase());
        const asked = state.isWithinRateLimit.mock.calls.map(
            ([request]) => request,
        );
        expect(asked).toMatchObject([
            { bucket: 'auth-mail-sign-in', windowMs: 5 * 60_000 },
            { bucket: 'auth-mail-sign-in-month', max: MOST_LINKS_A_MONTH },
            { bucket: 'auth-mail-password-reset', windowMs: 60 * 60_000 },
            { bucket: 'auth-mail-password-reset-month' },
        ]);
        expect(new Set(asked.map(({ key }) => key)).size).toBe(1);
        expect(asked[0]?.key).not.toContain('@');
    });

    it('takes no link of the month while the last one still works', async () => {
        state.isWithinRateLimit.mockResolvedValueOnce(false);
        await expect(mayGetLink(EmailLink.SignIn, EMAIL)).resolves.toBe(false);
        expect(state.isWithinRateLimit).toHaveBeenCalledOnce();
    });

    it('leaves a part for others when one address is asked for all the time', () => {
        const { budget, kinds } = MAIL_RULES;
        for (const kind of [
            EmailKind.MagicLink,
            EmailKind.PasswordReset,
        ] as const) {
            const { mostADay, mostToOneAnHour, share } = kinds[kind];
            expect(MOST_LINKS_A_MONTH).toBeLessThan(share * budget.mostAMonth);
            expect(MOST_LINKS_A_MONTH).toBeLessThan(mostADay);
            expect(MOST_LINKS_A_MONTH).toBeLessThan(mostToOneAnHour);
        }
    });

    it('is forgotten with the person', async () => {
        const body = (to: string) =>
            JSON.stringify({ subject: '', text: '', to: [to] });
        const queries = answerWith(({ text }) =>
            text.startsWith('select')
                ? [
                      { body: body('gone@x.test'), id: 'theirs' },
                      { body: body('other@x.test'), id: 'of-another' },
                  ]
                : [],
        );
        await forgetMailTo({ email: 'gone@x.test', id: 'user-7' });
        expect(queries.at(-1)?.text).toContain('delete from "mail_outbox"');
        expect(queries.at(-1)?.params).toEqual(['theirs']);
    });

    it('never lets a removal fail', async () => {
        answerWith(() => {
            throw new Error('no connection');
        });
        await forgetMailTo({ email: 'gone@x.test', id: 'user-7' });
        expect(state.captureError).toHaveBeenCalledOnce();
        expect(JSON.stringify(state.captureError.mock.calls)).not.toContain(
            'gone@x.test',
        );
    });
});

describe('an address that got enough links', () => {
    it('gets no new one, so the last one keeps working', async () => {
        const send = vi.fn<() => Promise<void>>().mockResolvedValue();
        const refuse = () => Promise.resolve(null);
        await authMagicLinkOptions(refuse, send).sendMagicLink(
            { email: EMAIL, token: 'abc', url: LINK },
            undefined,
        );
        await authEmailVerificationOptions(refuse, send).sendVerificationEmail(
            {
                token: 'abc',
                url: LINK,
                user: { createdAt: new Date(), email: EMAIL } as never,
            },
            undefined,
        );
        expect(send).not.toHaveBeenCalled();
    });
});
