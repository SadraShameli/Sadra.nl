import type { BetterAuthPlugin } from 'better-auth';

import { APIError, createAuthMiddleware } from 'better-auth/api';
import { z } from 'zod';

import type { RequestLimit } from '~/lib/observability/requestCounts';

import { AuthErrorCode } from '~/lib/auth/AuthErrorCode';
import { EmailLink } from '~/lib/auth/EmailLink';
import {
    type AskedLink,
    askerOf,
    doorLimits,
    mailKindOf,
    ownLimits,
    type OwnMailKind,
} from '~/lib/auth/mailDoor';
import { EmailKind } from '~/lib/email/EmailKind';
import { retryOnPoolConnectionTimeout } from '~/server/db/retryOnPoolConnectionTimeout';

const LINK_OF_PATH: ReadonlyMap<string, AskedLink> = new Map([
    ['/request-password-reset', EmailLink.PasswordReset],
    ['/send-verification-email', EmailLink.Verification],
    ['/sign-in/magic-link', EmailLink.SignIn],
    ['/sign-up/email', EmailLink.Verification],
]);
const OWN_KIND_OF_PATH: ReadonlyMap<string, OwnMailKind> = new Map([
    ['/change-email', EmailKind.EmailChange],
    ['/delete-user', EmailKind.AccountDeletion],
]);

const mailRequestSchema = z.object({ email: z.string() });

interface MailDoor {
    readonly canSend: () => boolean;
    readonly consume: (limit: RequestLimit) => Promise<boolean>;
    readonly fullKinds: () => Promise<readonly string[]>;
    readonly secondsUntilReset: (limit: RequestLimit) => Promise<number>;
}

export function mailRequestLimit({
    canSend,
    consume,
    fullKinds,
    secondsUntilReset,
}: MailDoor) {
    const isWithin = (limit: RequestLimit) =>
        retryOnPoolConnectionTimeout(() => consume(limit));
    const pass = async (limits: readonly RequestLimit[]): Promise<void> => {
        for (const limit of limits) {
            if (await isWithin(limit)) continue;
            throw new APIError(
                'TOO_MANY_REQUESTS',
                {
                    code: AuthErrorCode.TooManyMails,
                    message: 'Too many emails requested.',
                },
                { 'Retry-After': String(await secondsUntilReset(limit)) },
            );
        }
    };
    return {
        hooks: {
            before: [
                {
                    handler: createAuthMiddleware(async (context) => {
                        const { path, request } = context;
                        const { authCookies, rateLimit, secret } =
                            context.context;
                        if (!request || !rateLimit.enabled) return;
                        if (!canSend()) throw noMail();
                        const link = LINK_OF_PATH.get(path);
                        const ownKind = OWN_KIND_OF_PATH.get(path);
                        if (link === undefined) {
                            const session = await context.getSignedCookie(
                                authCookies.sessionToken.name,
                                secret,
                            );
                            if (!session || ownKind === undefined) return;
                            await pass(ownLimits(session));
                            const full = await fullKinds();
                            if (full.includes(ownKind)) throw noMail();
                            return;
                        }
                        const { data } = mailRequestSchema.safeParse(
                            context.body,
                        );
                        if (data === undefined) return;
                        const asker = askerOf(
                            request,
                            link,
                            data.email,
                            secret,
                        );
                        await pass(doorLimits(asker));
                        const kind = await mailKindOf(
                            asker,
                            await fullKinds(),
                            isWithin,
                        );
                        if (kind === null) throw noMail();
                    }),
                    matcher: ({ path = '' }) =>
                        LINK_OF_PATH.has(path) || OWN_KIND_OF_PATH.has(path),
                },
            ],
        },
        id: 'mail-request-limit',
    } satisfies BetterAuthPlugin;
}

function noMail(): APIError {
    return new APIError('SERVICE_UNAVAILABLE', {
        code: AuthErrorCode.MailUnavailable,
        message: 'This site cannot send this email now.',
    });
}
