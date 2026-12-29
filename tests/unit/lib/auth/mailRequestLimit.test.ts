import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RequestCounter } from '~tests/stubs/RequestCounter';

import { AuthErrorCode } from '~/lib/auth/AuthErrorCode';
import { rememberBrowser } from '~/lib/auth/knownBrowser';
import { chosenMailKind, withMailChoice } from '~/lib/auth/mailChoice';
import { mailRequestLimit } from '~/lib/auth/mailRequestLimit';
import {
    authIpAddressOptions,
    authRateLimitOptions,
    withVisitorAddress,
} from '~/lib/auth/rateLimitOptions';
import { EmailKind } from '~/lib/email/EmailKind';

const BASE = 'http://localhost:3000';
const DAY_MS = 24 * 60 * 60 * 1000;
const KNOWN = 'known@x.test';
const PASSWORD = 'Quartz-Lantern-Harbor-97';
const RESET = '/request-password-reset';
const SECRET = 'mail-request-test-secret-0123456789';

async function setUp(canSend = true) {
    const counter = new RequestCounter();
    const full: string[] = [];
    const sent: { kind: EmailKind | null; to: string; url: string }[] = [];
    const send = (to: string, url: string): Promise<void> => {
        sent.push({ kind: chosenMailKind(), to, url });
        return Promise.resolve();
    };
    const tables = {
        account: [],
        rateLimit: [],
        session: [],
        user: [] as { emailVerified: boolean }[],
        verification: [],
    };
    const auth = betterAuth({
        advanced: { ipAddress: authIpAddressOptions },
        baseURL: BASE,
        database: memoryAdapter(tables),
        emailAndPassword: {
            enabled: true,
            sendResetPassword: ({ url, user }) => send(user.email, url),
        },
        emailVerification: {
            sendOnSignUp: true,
            sendVerificationEmail: ({ url, user }) => send(user.email, url),
        },
        plugins: [
            mailRequestLimit({
                canSend: () => canSend,
                consume: counter.consume,
                fullKinds: () => Promise.resolve(full),
                secondsUntilReset: counter.secondsUntilReset,
            }),
            rememberBrowser(SECRET),
        ],
        rateLimit: {
            ...authRateLimitOptions(true),
            customRules: {
                '/change-email': false,
                '/delete-user': false,
                [RESET]: false,
                '/sign-in/email': false,
            },
        },
        secret: SECRET,
        user: {
            changeEmail: {
                enabled: true,
                sendChangeEmailConfirmation: ({ url, user }) =>
                    send(user.email, url),
            },
            deleteUser: {
                enabled: true,
                sendDeleteAccountVerification: ({ url, user }) =>
                    send(user.email, url),
            },
        },
    });
    await auth.api.signUpEmail({
        body: { email: KNOWN, name: 'Known', password: PASSWORD },
    });
    for (const user of tables.user) user.emailVerified = true;
    sent.length = 0;
    const ask = (request: Request) =>
        withMailChoice(() => auth.handler(withVisitorAddress(request)));
    const get = (url: string) => ask(new Request(url));
    const post = (path: string, body: object, ip: string, cookie = '') =>
        ask(
            new Request(`${BASE}/api/auth${path}`, {
                body: JSON.stringify(body),
                headers: {
                    'content-type': 'application/json',
                    cookie,
                    origin: BASE,
                    'x-forwarded-for': ip,
                },
                method: 'POST',
            }),
        );
    const reset = (email: string, visitor: number, cookie = '') =>
        post(RESET, { email }, `198.51.100.${String(visitor)}`, cookie);
    const logIn = async (): Promise<string> => {
        const response = await post(
            '/sign-in/email',
            { email: KNOWN, password: PASSWORD },
            '192.0.2.1',
        );
        return response.headers
            .getSetCookie()
            .map((cookie) => cookie.split(';', 1)[0] ?? '')
            .join('; ');
    };
    const change = (newEmail: string, cookie: string) =>
        post('/change-email', { newEmail }, '192.0.2.1', cookie);
    return { change, counter, full, get, logIn, post, reset, sent };
}

async function answerOf(response: Response) {
    return { body: await response.text(), status: response.status };
}

function errorIn(response: Response): null | string {
    const location = response.headers.get('location') ?? '';
    return new URL(location, BASE).searchParams.get('error');
}

afterEach(() => {
    vi.useRealTimers();
});

describe('the limit on requests for mail', () => {
    it('answers the same for a known and an unknown address', async () => {
        const { reset, sent } = await setUp();
        for (let time = 0; time < 6; time += 1) {
            const known = await answerOf(await reset(KNOWN, 1));
            const unknown = await answerOf(await reset('nobody@x.test', 2));
            expect(known).toEqual(unknown);
            expect(known.status).toBe(time < 5 ? 200 : 429);
        }
        expect(sent).toHaveLength(5);
    });

    it('ends within a day and says when', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        const { reset } = await setUp();
        for (let time = 0; time < 5; time += 1) await reset(KNOWN, 1);
        vi.advanceTimersByTime(DAY_MS - 90_000);
        const refused = await reset(KNOWN, 1);
        expect(refused.status).toBe(429);
        expect(refused.headers.get('retry-after')).toBe('90');
        await expect(refused.json()).resolves.toMatchObject({
            code: AuthErrorCode.TooManyMails,
        });
        vi.advanceTimersByTime(90_000);
        expect((await reset(KNOWN, 1)).status).toBe(200);
    });

    it('hands the chosen kind to the mail, whatever the way there', async () => {
        const { change, get, logIn, post, reset, sent } = await setUp();
        const cookies = await logIn();
        await reset(KNOWN, 1);
        await reset(KNOWN, 1, cookies);
        await post(
            '/sign-up/email',
            { email: 'new@x.test', name: 'New', password: PASSWORD },
            '198.51.100.2',
        );
        await change('next@x.test', cookies);
        await get(sent.at(-1)?.url ?? '');

        expect(sent.map(({ kind, to }) => [to, kind])).toEqual([
            [KNOWN, EmailKind.NewcomerPasswordReset],
            [KNOWN, EmailKind.PasswordReset],
            ['new@x.test', EmailKind.EmailVerification],
            [KNOWN, EmailKind.EmailChange],
            ['next@x.test', EmailKind.EmailChange],
        ]);
    });

    it('counts a member by the account, also after a new login', async () => {
        const { change, logIn } = await setUp();
        for (let time = 0; time < 6; time += 1) {
            const { status } = await change(
                `next-${String(time)}@x.test`,
                await logIn(),
            );
            expect(status).toBe(200);
        }
        expect((await change('last@x.test', await logIn())).status).toBe(429);
    });

    it('counts the approval of several new addresses for one account', async () => {
        const { change, full, get, logIn, sent } = await setUp();
        full.push(EmailKind.SpareLink);
        const cookies = await logIn();
        const approvals: string[] = [];
        for (const name of ['a', 'b']) {
            await change(`${name}@x.test`, cookies);
            const approval = sent.at(-1)?.url ?? '';
            approvals.push(approval);
            expect(errorIn(await get(approval))).toBeNull();
        }
        expect(sent.map(({ to }) => to)).toEqual([
            KNOWN,
            'a@x.test',
            KNOWN,
            'b@x.test',
        ]);

        const again = await get(approvals[0] ?? '');
        expect(again.status).toBe(302);
        expect(errorIn(again)).toBe(AuthErrorCode.MailUnavailable);
        await get(approvals[1] ?? '');
        const over = await get(approvals[1] ?? '');
        expect(errorIn(over)).toBe(AuthErrorCode.TooManyMails);
        expect(sent).toHaveLength(4);
    });

    it('counts no forged approval', async () => {
        const { counter, get } = await setUp();
        const claims = Buffer.from(
            JSON.stringify({
                email: KNOWN,
                requestType: 'change-email-confirmation',
                updateTo: 'next@x.test',
                userId: 'somebody',
            }),
        ).toString('base64url');
        await get(`${BASE}/api/auth/verify-email?token=e30.${claims}.x`);
        expect(counter.stored).toBe('');
    });

    it('tells everybody the same while the site has no settings', async () => {
        const { reset, sent } = await setUp(false);
        const known = await answerOf(await reset(KNOWN, 1));
        expect(known.status).toBe(503);
        expect(known.body).toContain(AuthErrorCode.MailUnavailable);
        expect(await answerOf(await reset('nobody@x.test', 2))).toEqual(known);
        expect(sent).toEqual([]);
    });

    it('tells everybody the same while no mail is left', async () => {
        const { full, logIn, post, reset, sent } = await setUp();
        full.push(
            EmailKind.AccountDeletion,
            EmailKind.NewcomerPasswordReset,
            EmailKind.SpareLink,
        );
        const known = await answerOf(await reset(KNOWN, 1));
        expect(known.status).toBe(503);
        expect(await answerOf(await reset('nobody@x.test', 2))).toEqual(known);
        const removal = await post(
            '/delete-user',
            { password: PASSWORD },
            '192.0.2.1',
            await logIn(),
        );
        expect(removal.status).toBe(503);
        expect(sent).toEqual([]);
    });

    it('stores neither the address nor the visitor as they are', async () => {
        const { counter, reset } = await setUp();
        await reset(KNOWN, 1);
        expect(counter.stored).not.toBe('');
        expect(counter.stored).not.toMatch(/known@|198\.51/u);
    });
});
