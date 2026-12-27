import type { BetterAuthPlugin } from 'better-auth';

import { createAuthMiddleware } from 'better-auth/api';
import { parseCookies } from 'better-auth/cookies';
import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'known-browser';
const KEPT_SECONDS = 365 * 24 * 60 * 60;

export function isKnownBrowser(
    headers: Headers,
    address: string,
    secret: string,
): boolean {
    const given = parseCookies(headers.get('cookie') ?? '').get(COOKIE) ?? '';
    const shown = Buffer.from(given);
    const expected = Buffer.from(markOf(address, secret));
    return shown.length === expected.length && timingSafeEqual(shown, expected);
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
                            context.setCookie(
                                COOKIE,
                                markOf(next.user.email, secret),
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

function markOf(address: string, secret: string): string {
    return createHmac('sha256', secret)
        .update(`${COOKIE} ${address.toLowerCase()}`)
        .digest('base64url');
}
