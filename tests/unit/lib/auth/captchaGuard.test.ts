import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { magicLink } from 'better-auth/plugins';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthErrorCode } from '~/lib/auth/AuthErrorCode';
import { captchaGuard } from '~/lib/auth/captchaGuard';
import { CAPTCHA_HEADER } from '~/lib/captcha/captcha';

const environment = vi.hoisted((): Record<string, string | undefined> => ({
    NEXT_PUBLIC_SERVER_URL: 'https://example.test',
}));
const captureError = vi.hoisted(() => vi.fn());

vi.mock('~/environment', () => ({ environment }));
vi.mock('~/lib/observability/logger', () => ({ captureError }));

const BASE = 'https://example.test';
const EMAIL = 'nina@example.test';
const PASSWORD = 'Quartz-Lantern-Harbor-97';
const siteverify = vi.fn<typeof fetch>();

function answers(answer: object): void {
    siteverify.mockImplementation(() =>
        Promise.resolve(
            Response.json({
                action: 'sign-in',
                hostname: 'example.test',
                success: true,
                ...answer,
            }),
        ),
    );
}

function site() {
    return betterAuth({
        baseURL: BASE,
        database: memoryAdapter({
            account: [],
            session: [],
            user: [],
            verification: [],
        }),
        emailAndPassword: {
            enabled: true,
            sendResetPassword: () => Promise.resolve(),
        },
        plugins: [
            captchaGuard(),
            magicLink({ sendMagicLink: () => Promise.resolve() }),
        ],
        rateLimit: { enabled: false },
        secret: 'captcha-test-secret-0123456789abcdef',
    });
}

async function post(
    auth: ReturnType<typeof site>,
    path: string,
    body: object,
    headers: Record<string, string> = {},
) {
    const response = await auth.handler(
        new Request(`${BASE}/api/auth${path}`, {
            body: JSON.stringify(body),
            headers: {
                'content-type': 'application/json',
                origin: BASE,
                ...headers,
            },
            method: 'POST',
        }),
    );
    const answer = (await response.json()) as { code?: string };
    return { code: answer.code, response, status: response.status };
}

const logIn = (headers?: Record<string, string>) =>
    post(
        site(),
        '/sign-in/email',
        { email: EMAIL, password: PASSWORD },
        headers,
    );

beforeEach(() => {
    environment.TURNSTILE_SECRET_KEY = 'invented-secret';
    vi.stubGlobal('fetch', siteverify);
    siteverify.mockReset();
    captureError.mockReset();
    answers({});
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the captcha in front of logging in', () => {
    it('lets a passed check through, with the visitor behind Cloudflare', async () => {
        const answer = await logIn({
            [CAPTCHA_HEADER]: 'token',
            'x-forwarded-for': '192.0.2.7, 172.64.0.1',
        });

        expect(answer.code).toBe(AuthErrorCode.InvalidEmailOrPassword);
        const sent = siteverify.mock.calls[0]?.[1]?.body as URLSearchParams;
        expect(Object.fromEntries(sent)).toEqual({
            remoteip: '192.0.2.7',
            response: 'token',
            secret: 'invented-secret',
        });
    });

    it('refuses a request without a token and asks nobody', async () => {
        expect(await logIn()).toMatchObject({
            code: AuthErrorCode.CaptchaFailed,
            status: 403,
        });
        expect(siteverify).not.toHaveBeenCalled();
    });

    it.each([
        ['a failed check', { success: false }],
        ['a token of another form', { action: 'sign-up' }],
        ['a token of another host', { hostname: 'elsewhere.test' }],
    ])('refuses %s', async (_name, answer) => {
        answers(answer);

        expect(await logIn({ [CAPTCHA_HEADER]: 'token' })).toMatchObject({
            code: AuthErrorCode.CaptchaFailed,
            status: 403,
        });
    });

    it.each([
        [
            'when Cloudflare cannot be reached',
            () => Promise.reject(new Error('gone')),
        ],
        [
            'when the secret is wrong',
            () =>
                Promise.resolve(
                    Response.json({
                        'error-codes': ['invalid-input-secret'],
                        success: false,
                    }),
                ),
        ],
    ])('stays shut and reports it %s', async (_name, answer) => {
        siteverify.mockImplementation(answer);

        expect(await logIn({ [CAPTCHA_HEADER]: 'token' })).toMatchObject({
            code: AuthErrorCode.CaptchaUnavailable,
            status: 503,
        });
        expect(captureError).toHaveBeenCalledOnce();
    });

    it('is not there without keys', async () => {
        environment.TURNSTILE_SECRET_KEY = undefined;

        expect((await logIn()).code).toBe(AuthErrorCode.InvalidEmailOrPassword);
        expect(siteverify).not.toHaveBeenCalled();
    });

    it('leaves calls of the server itself alone', async () => {
        await site().api.signUpEmail({
            body: { email: EMAIL, name: 'Nina', password: PASSWORD },
        });

        expect(siteverify).not.toHaveBeenCalled();
    });

    it.each([
        '/sign-up/email',
        '/sign-in/magic-link',
        '/request-password-reset',
        '/send-verification-email',
    ])('guards %s', async (path) => {
        const answer = await post(site(), path, {
            email: EMAIL,
            name: 'Nina',
            password: PASSWORD,
        });

        expect(answer.code).toBe(AuthErrorCode.CaptchaFailed);
    });

    it('lets somebody who is logged in ask for a new password, for no one else', async () => {
        const auth = site();
        const { headers } = await auth.api.signUpEmail({
            body: { email: EMAIL, name: 'Nina', password: PASSWORD },
            returnHeaders: true,
        });
        const cookie = headers
            .getSetCookie()
            .map((line) => line.split(';', 1)[0] ?? '')
            .join('; ');
        const reset = (email: string) =>
            post(auth, '/request-password-reset', { email }, { cookie });

        expect((await reset(EMAIL)).status).toBe(200);
        expect((await reset('other@example.test')).code).toBe(
            AuthErrorCode.CaptchaFailed,
        );
    });
});
