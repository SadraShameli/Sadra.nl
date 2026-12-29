import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthMiddleware, getIP } from 'better-auth/api';

import { hashOf } from '~/lib/crypto/hashOf';
import type { isWithinRateLimit } from '~/lib/observability/rate-limit';
import { visitorAddress } from '~/lib/observability/visitorAddress';
import { retryOnPoolConnectionTimeout } from '~/server/db/retryOnPoolConnectionTimeout';

const SESSION_PATH = '/get-session';
const SESSION_WINDOW_SECONDS = 60;

export async function sessionBucketKey(
    ip: null | string,
    readSignedToken: () => Promise<false | null | string | undefined>,
): Promise<null | string> {
    const token = await readSignedToken();
    return token ? hashOf(token) : ip;
}

export function sessionRateLimit(consume: typeof isWithinRateLimit) {
    return {
        hooks: {
            before: [
                {
                    handler: createAuthMiddleware(async (context) => {
                        if (
                            !context.request ||
                            !context.context.rateLimit.enabled
                        )
                            return;
                        const tokenName =
                            context.context.authCookies.sessionToken.name;
                        if (!context.getCookie(tokenName)) return;
                        const key = await sessionBucketKey(
                            getIP(context.request, context.context.options),
                            () =>
                                context.getSignedCookie(
                                    tokenName,
                                    context.context.secret,
                                ),
                        );
                        if (key === null) return;
                        if (
                            !(await retryOnPoolConnectionTimeout(() =>
                                consume({
                                    bucket: 'auth-session',
                                    key,
                                    max: 120,
                                    windowMs: SESSION_WINDOW_SECONDS * 1000,
                                }),
                            ))
                        ) {
                            throw new APIError(
                                'TOO_MANY_REQUESTS',
                                { message: 'Too many session requests.' },
                                {
                                    'Retry-After': String(
                                        SESSION_WINDOW_SECONDS,
                                    ),
                                },
                            );
                        }
                    }),
                    matcher: (context) => context.path === SESSION_PATH,
                },
            ],
        },
        id: 'session-rate-limit',
    } satisfies BetterAuthPlugin;
}

const RATE_LIMIT_WINDOW_SECONDS = 15 * 60;
const RATE_LIMIT_MAX_REQUESTS = 30;

export function authRateLimitOptions(isEnabled: boolean) {
    return {
        customRules: { [SESSION_PATH]: false as const },
        enabled: isEnabled,
        max: RATE_LIMIT_MAX_REQUESTS,
        storage: 'database',
        window: RATE_LIMIT_WINDOW_SECONDS,
    } satisfies BetterAuthOptions['rateLimit'];
}

// Better Auth reads a header of ours: its own trusted proxies setting would walk
// further left than the one step `visitorAddress` takes.
const VISITOR_HEADER = 'x-visitor-address';

export const authIpAddressOptions = {
    ipAddressHeaders: [VISITOR_HEADER],
} satisfies NonNullable<
    NonNullable<BetterAuthOptions['advanced']>['ipAddress']
>;

export function visitorHeaders(headers: Headers): Headers {
    const own = new Headers(headers);
    const address = visitorAddress(headers.get('x-forwarded-for'));
    if (address === null) own.delete(VISITOR_HEADER);
    else own.set(VISITOR_HEADER, address);
    return own;
}

export function withVisitorAddress(request: Request): Request {
    return new Request(request, { headers: visitorHeaders(request.headers) });
}
