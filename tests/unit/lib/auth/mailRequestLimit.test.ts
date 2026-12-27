import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthErrorCode } from '~/lib/auth/AuthErrorCode';
import { rememberBrowser } from '~/lib/auth/knownBrowser';
import { mailRequestLimit } from '~/lib/auth/mailRequestLimit';
import {
    authIpAddressOptions,
    authRateLimitOptions,
} from '~/lib/auth/rateLimitOptions';
import { EmailKind } from '~/lib/email/EmailKind';

import { RequestCounter } from '~tests/stubs/RequestCounter';

const BASE = 'http://localhost:3000';
const DAY_MS = 24 * 60 * 60 * 1000;
const KNOWN = 'known@x.test';
const PASSWORD = 'Quartz-Lantern-Harbor-97';
const RESET = '/request-password-reset';
const SECRET = 'mail-request-test-secret-0123456789';

async function setUp({
    canSend = true,
    full = [],
}: { canSend?: boolean; full?: readonly string[] } = {}) {
    const counter = new RequestCounter();
    const send = vi.fn<() => Promise<void>>().mockResolvedValue();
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
        emailAndPassword: { enabled: true, sendResetPassword: send },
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
                '/delete-user': false,
                [RESET]: false,
                '/sign-in/email': false,
            },
        },
        secret: SECRET,
        user: {
            deleteUser: { enabled: true, sendDeleteAccountVerification: send },
        },
    });
    await auth.api.signUpEmail({
        body: { email: KNOWN, name: 'Known', password: PASSWORD },
    });
    for (const user of tables.user) user.emailVerified = true;
    const post = (path: string, body: object, ip: string, cookie = '') =>
        auth.handler(
            new Request(`${BASE}/api/auth${path}`, {
                body: JSON.stringify(body),
                headers: {
                    'content-type': 'application/json',
                    cookie,
                    origin: BASE,
                    'x-real-ip': ip,
                },
                method: 'POST',
            }),
        );
    const reset = (email: string, visitor: number, cookie = '') =>
        post(RESET, { email }, `198.51.100.${String(visitor)}`, cookie);
    const logIn = async () => {
        const response = await post(
            '/sign-in/email',
            { email: KNOWN, password: PASSWORD },
            '192.0.2.1',
        );
        return response.headers
            .getSetCookie()
            .map((cookie) => cookie.split(';', 1)[0] ?? '');
    };
    return { counter, logIn, post, reset, send };
}

async function answerOf(response: Response) {
    return { body: await response.text(), status: response.status };
}

afterEach(() => {
    vi.useRealTimers();
});

describe('the limit on requests for mail', () => {
    it('answers the same for a known and an unknown address', async () => {
        const { reset, send } = await setUp();
        for (let time = 0; time < 6; time += 1) {
            const known = await answerOf(await reset(KNOWN, 1));
            const unknown = await answerOf(await reset('nobody@x.test', 2));
            expect(known).toEqual(unknown);
            expect(known.status).toBe(time < 5 ? 200 : 429);
        }
        expect(send).toHaveBeenCalledTimes(5);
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

    it('lets the browser of the person through when strangers filled the day', async () => {
        const { logIn, reset } = await setUp();
        const cookies = await logIn();
        const mark = cookies.find((cookie) =>
            cookie.startsWith('known-browser='),
        );
        for (let visitor = 1; visitor <= 3; visitor += 1) {
            for (let time = 0; time < 5; time += 1) {
                await reset(KNOWN, visitor);
            }
        }
        expect((await reset(KNOWN, 9)).status).toBe(429);
        expect((await reset(KNOWN, 9, mark)).status).toBe(200);
        expect((await reset(KNOWN, 9, `${mark ?? ''}x`)).status).toBe(429);
        expect(mark).not.toContain('known@');
    });

    it('counts somebody who is logged in by the login, not by the network', async () => {
        const { logIn, post } = await setUp();
        const remove = async (cookies: readonly string[]) => {
            const response = await post(
                '/delete-user',
                { password: PASSWORD },
                '192.0.2.1',
                cookies.join('; '),
            );
            return response.status;
        };
        const first = await logIn();
        const second = await logIn();
        for (let time = 0; time < 5; time += 1) {
            expect(await remove(first)).toBe(200);
        }
        expect(await remove(first)).toBe(429);
        expect(await remove(second)).toBe(200);
    });

    it.each([
        ['has no settings', { canSend: false }],
        [
            'has no mail left',
            { full: [EmailKind.NewcomerPasswordReset, EmailKind.SpareLink] },
        ],
    ])('tells everybody the same while the site %s', async (_, given) => {
        const { reset, send } = await setUp(given);
        const known = await answerOf(await reset(KNOWN, 1));
        expect(known.status).toBe(503);
        expect(known.body).toContain(AuthErrorCode.MailUnavailable);
        expect(await answerOf(await reset('nobody@x.test', 2))).toEqual(known);
        expect(send).not.toHaveBeenCalled();
    });

    it('says so to a member when no mail about the account is left', async () => {
        const { logIn, post, send } = await setUp({
            full: [EmailKind.AccountDeletion],
        });
        const cookies = await logIn();
        const refused = await post(
            '/delete-user',
            { password: PASSWORD },
            '192.0.2.1',
            cookies.join('; '),
        );
        expect(refused.status).toBe(503);
        expect(send).not.toHaveBeenCalled();
    });

    it('stores neither the address nor the visitor as they are', async () => {
        const { counter, reset } = await setUp();
        await reset(KNOWN, 1);
        expect(counter.stored).not.toBe('');
        expect(counter.stored).not.toMatch(/known@|198\.51/u);
    });
});
