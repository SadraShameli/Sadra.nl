import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { magicLink } from 'better-auth/plugins';
import { admin } from 'better-auth/plugins/admin';
import { vi } from 'vitest';
import { z } from 'zod';

import { authEmailAndPasswordOptions } from '~/lib/auth/emailAndPasswordOptions';
import { emailCodeSecurity } from '~/lib/auth/emailCodeOptions';
import {
    authEmailVerificationOptions,
    authMagicLinkOptions,
    authVerificationOptions,
} from '~/lib/auth/emailLinkOptions';
import { rememberBrowser } from '~/lib/auth/knownBrowser';
import { linkErrorRedirect } from '~/lib/auth/linkErrorRedirect';
import { type CodeEmailLink, withMailProof } from '~/lib/auth/mailProofs';
import { mailText } from '~/lib/auth/mailText';
import { adminPluginOptions } from '~/lib/auth/permissions';
import { authRateLimitOptions } from '~/lib/auth/rateLimitOptions';
import { retireReplacedSession } from '~/lib/auth/sessionReplacement';
import { authUserOptions } from '~/lib/auth/userOptions';
import { Locale } from '~/lib/i18n/Locale';
import { LOCALE_HEADER } from '~/lib/i18n/localeHeader';
import type { isWithinRateLimit } from '~/lib/observability/rate-limit';
import { routes } from '~/lib/site/routes';

export const BASE_URL = 'https://sadra.nl';
export const PASSWORD = 'Quartz-Lantern-Harbor-97';

export interface SentEmail {
    readonly code: null | string;
    readonly locale: Locale;
    readonly to: string;
    readonly url: string;
}

interface HarnessOptions {
    readonly consume?: typeof isWithinRateLimit;
    readonly databaseHooks?: Parameters<typeof betterAuth>[0]['databaseHooks'];
    readonly isRateLimited?: boolean;
    readonly keep?: () => Promise<boolean>;
    readonly log?: (...parts: unknown[]) => void;
}

const errorBodySchema = z.object({ code: z.string() });

export function buildHarness({
    consume = () => Promise.resolve(true),
    databaseHooks,
    isRateLimited = false,
    keep = () => Promise.resolve(true),
    log = vi.fn(),
}: HarnessOptions = {}) {
    const sent: SentEmail[] = [];
    const record = async (
        to: string,
        url: string,
        code: null | string,
        request: Request | undefined,
    ) => {
        const isKept = await keep();
        if (isKept) {
            const { locale } = mailText(request).format;
            sent.push({ code, locale, to, url });
        }
        return isKept;
    };
    const recordPlain = async (
        to: string,
        url: string,
        request: Request | undefined,
    ) => {
        await record(to, url, null, request);
    };
    const tables = {
        account: [],
        rateLimit: [],
        session: [],
        user: [],
        verification: [] as { identifier: string; value: string }[],
    };
    const secret = 'email-code-test-secret-0123456789';
    const emailCode = emailCodeSecurity(secret, consume);
    const auth = betterAuth({
        baseURL: BASE_URL,
        database: memoryAdapter(tables),
        databaseHooks,
        disabledPaths: emailCode.disabledPaths,
        emailAndPassword: authEmailAndPasswordOptions(recordPlain),
        emailVerification: authEmailVerificationOptions(
            withProof,
            (to, url, signUp, request) =>
                record(to, url, signUp?.code ?? null, request),
        ),
        hooks: { after: retireReplacedSession },
        logger: { level: 'debug', log },
        onAPIError: { errorURL: routes.auth.error },
        plugins: [
            magicLink(authMagicLinkOptions(withProof, record)),
            emailCode.plugin,
            emailCode.guard,
            linkErrorRedirect(),
            rememberBrowser(secret),
            admin(adminPluginOptions),
        ],
        rateLimit: authRateLimitOptions(isRateLimited),
        secret,
        socialProviders: {
            github: { clientId: 'client', clientSecret: 'secret' },
        },
        user: authUserOptions({
            confirmAccountDeletion: recordPlain,
            confirmEmailChange: (to, _newEmail, url, request) =>
                recordPlain(to, url, request),
        }),
        verification: authVerificationOptions,
    });

    function withProof(
        link: CodeEmailLink,
        email: string,
        token: string,
        keepIt: (code: string) => Promise<boolean>,
    ): Promise<void> {
        return withMailProof(auth, link, email, token, keepIt);
    }

    const get = (url: string, cookie = '') =>
        auth.handler(new Request(url, { headers: { cookie } }));

    const post = (
        path: string,
        body: object,
        cookie = '',
        locale = Locale.English,
    ) =>
        auth.handler(
            new Request(`${BASE_URL}/api/auth${path}`, {
                body: JSON.stringify(body),
                headers: {
                    'content-type': 'application/json',
                    cookie,
                    [LOCALE_HEADER]: locale,
                    origin: BASE_URL,
                },
                method: 'POST',
            }),
        );

    const lastSent = (): SentEmail => {
        const email = sent.at(-1);
        if (email === undefined) throw new TypeError('no email sent');
        return email;
    };

    const lastCode = (): string => {
        const { code } = lastSent();
        if (code === null) throw new TypeError('the email has no code');
        return code;
    };

    const requestSignIn = async (email: string): Promise<string> => {
        await post('/sign-in/magic-link', { email });
        return lastCode();
    };

    const signUp = async (email: string, callbackURL = '/profile') => {
        await post('/sign-up/email', {
            callbackURL,
            email,
            name: 'Member',
            password: PASSWORD,
        });
        return lastSent();
    };

    return { auth, get, lastSent, post, requestSignIn, sent, signUp, tables };
}

export async function errorCodeOf(
    response: Promise<Response>,
): Promise<string> {
    const settled = await response;
    const { code } = errorBodySchema.parse(await settled.json());
    return code;
}

export function sessionCookie(response: Response): string {
    const cookie = response.headers
        .getSetCookie()
        .find((value) => value.includes('session_token='));
    return cookie?.split(';', 1)[0] ?? '';
}

export async function statusOf(response: Promise<Response>): Promise<number> {
    const { status } = await response;
    return status;
}

export function wrongCode(code: string): string {
    return code === '000000' ? '111111' : '000000';
}
