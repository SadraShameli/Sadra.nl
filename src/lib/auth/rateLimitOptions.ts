import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth';

import { APIError, createAuthMiddleware, getIP } from 'better-auth/api';
import { createHash } from 'node:crypto';
import { z } from 'zod';

import type { isWithinRateLimit } from '~/lib/observability/rate-limit';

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

const HOUR_SECONDS = 60 * 60;
const MONTH_SECONDS = 31 * 24 * HOUR_SECONDS;

const MAIL_LIMITS = [
    { isPerAddress: true, max: 5, name: 'one', seconds: HOUR_SECONDS },
    { isPerAddress: true, max: 10, name: 'one-month', seconds: MONTH_SECONDS },
    { isPerAddress: false, max: 10, name: 'all', seconds: HOUR_SECONDS },
    { isPerAddress: false, max: 40, name: 'all-month', seconds: MONTH_SECONDS },
] as const;

const MAIL_PATHS: ReadonlySet<string> = new Set([
    '/change-email',
    '/delete-user',
    '/request-password-reset',
    '/send-verification-email',
    '/sign-in/magic-link',
    '/sign-up/email',
]);

const mailRequestSchema = z.object({ email: z.string().default('') });

export function mailRequestLimit(
    consume: typeof isWithinRateLimit,
    canSend: () => boolean,
) {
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
                        if (!canSend()) {
                            throw new APIError('SERVICE_UNAVAILABLE', {
                                message: 'This site cannot send email now.',
                            });
                        }
                        const ip = getIP(
                            context.request,
                            context.context.options,
                        );
                        if (ip === null) return;
                        const { data } = mailRequestSchema.safeParse(
                            context.body,
                        );
                        const address = data?.email.toLowerCase() ?? '';
                        for (const limit of MAIL_LIMITS) {
                            const { isPerAddress, max, name, seconds } = limit;
                            const key = isPerAddress ? `${ip} ${address}` : ip;
                            const isAllowed =
                                await retryOnPoolConnectionTimeout(() =>
                                    consume({
                                        bucket: `auth-mail-${name}`,
                                        key: hashOf(key),
                                        max,
                                        windowMs: seconds * 1000,
                                    }),
                                );
                            if (isAllowed) continue;
                            throw new APIError(
                                'TOO_MANY_REQUESTS',
                                { message: 'Too many emails requested.' },
                                { 'Retry-After': String(seconds) },
                            );
                        }
                    }),
                    matcher: ({ path = '' }) => MAIL_PATHS.has(path),
                },
            ],
        },
        id: 'mail-request-limit',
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

export const authIpAddressOptions = {
    ipAddressHeaders: ['x-real-ip', 'x-forwarded-for'],
} satisfies NonNullable<
    NonNullable<BetterAuthOptions['advanced']>['ipAddress']
>;

function hashOf(text: string): string {
    return createHash('sha256').update(text).digest('hex');
}
