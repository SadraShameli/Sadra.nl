import type { BetterAuthPlugin } from 'better-auth';

import { createAuthMiddleware } from 'better-auth/api';
import { parseCookies } from 'better-auth/cookies';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const COOKIE = 'known-browser';
const KEPT_SECONDS = 365 * 24 * 60 * 60;

export function knownBrowserOf(
    cookies: null | string,
    address: string,
    secret: string,
): null | string {
    const given = parseCookies(cookies ?? '').get(COOKIE) ?? '';
    const [browser = ''] = given.split('.', 1);
    const shown = Buffer.from(given);
    const expected = Buffer.from(markOf(browser, address, secret));
    return shown.length === expected.length && timingSafeEqual(shown, expected)
        ? browser
        : null;
}

export function rememberBrowser(secret: string) {
    return {
        hooks: {
            after: [
                {
                    handler: createAuthMiddleware((context) => {
                        const next = context.context.newSession;
                        if (
                            next?.user.emailVerified &&
                            !next.session.impersonatedBy
                        ) {
                            const { email } = next.user;
                            const browser =
                                knownBrowserOf(
                                    context.headers?.get('cookie') ?? null,
                                    email,
                                    secret,
                                ) ?? randomBytes(16).toString('base64url');
                            context.setCookie(
                                COOKIE,
                                markOf(browser, email, secret),
                                {
                                    httpOnly: true,
                                    maxAge: KEPT_SECONDS,
                                    path: '/',
                                    sameSite: 'lax',
                                    secure:
                                        context.context.options.advanced
                                            ?.useSecureCookies ?? false,
                                },
                            );
                        }
                        return Promise.resolve();
                    }),
                    matcher: () => true,
                },
            ],
        },
        id: 'known-browser',
    } satisfies BetterAuthPlugin;
}

function markOf(browser: string, address: string, secret: string): string {
    const signature = createHmac('sha256', secret)
        .update(`${COOKIE} ${browser} ${address.toLowerCase()}`)
        .digest('base64url');
    return `${browser}.${signature}`;
}
