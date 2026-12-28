import type { BetterAuthPlugin, GenericEndpointContext } from 'better-auth';
import {
    APIError,
    createAuthMiddleware,
    getIP,
    getSessionFromCtx,
} from 'better-auth/api';
import { verifyJWT } from 'better-auth/crypto';
import { z } from 'zod';

import { AuthErrorCode } from '~/lib/auth/AuthErrorCode';
import { EmailLink } from '~/lib/auth/EmailLink';
import { knownBrowserOf } from '~/lib/auth/knownBrowser';
import { failedLinkPage } from '~/lib/auth/linkErrorRedirect';
import { chooseMailKind } from '~/lib/auth/mailChoice';
import {
    type Admission,
    admitLink,
    admitOwn,
    type AskedLink,
    type OwnMailKind,
} from '~/lib/auth/mailDoor';
import { EmailKind } from '~/lib/email/EmailKind';
import type { RequestLimit } from '~/lib/observability/requestCounts';
import { retryOnPoolConnectionTimeout } from '~/server/db/retryOnPoolConnectionTimeout';

const APPROVAL_PATH = '/verify-email';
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

const approvalSchema = z.object({
    requestType: z.literal('change-email-confirmation'),
    userId: z.string(),
});
const mailRequestSchema = z.object({ email: z.string() });
const tokenSchema = z.object({ token: z.string() });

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
    const admit = async (
        context: GenericEndpointContext,
        request: Request,
    ): Promise<Admission | null> => {
        const { path } = context;
        const link = LINK_OF_PATH.get(path);
        if (link !== undefined) {
            const { data } = mailRequestSchema.safeParse(context.body);
            if (data === undefined) return null;
            const { options, secret } = context.context;
            const address = data.email.toLowerCase();
            const cookies = request.headers.get('cookie');
            const asker = {
                address,
                browser: knownBrowserOf(cookies, address, secret),
                ip: getIP(request, options),
                link,
            };
            return admitLink(asker, await fullKinds(), isWithin);
        }
        const kind = OWN_KIND_OF_PATH.get(path);
        if (kind === undefined) {
            const approverId = await approverOf(context);
            return approverId === null
                ? null
                : admitOwn(
                      EmailKind.EmailChange,
                      approverId,
                      await fullKinds(),
                      isWithin,
                  );
        }
        const [userId, full] = await Promise.all([
            accountOf(context),
            fullKinds(),
        ]);
        return userId === null ? null : admitOwn(kind, userId, full, isWithin);
    };
    return {
        hooks: {
            before: [
                {
                    handler: createAuthMiddleware(async (context) => {
                        const { path, request } = context;
                        if (!request || !context.context.rateLimit.enabled) {
                            return;
                        }
                        const admission = await admit(context, request);
                        if (admission === null) return;
                        if (admission.kind !== null && canSend()) {
                            chooseMailKind(admission.kind);
                            return;
                        }
                        const refusal = await refusalOf(
                            admission.kind === null ? admission.limit : null,
                            secondsUntilReset,
                        );
                        if (path !== APPROVAL_PATH) throw refusal;
                        throw context.redirect(
                            failedLinkPage(
                                path,
                                context.query,
                                refusal.body?.code ?? '',
                            ),
                        );
                    }),
                    matcher: ({ path = '' }) =>
                        path === APPROVAL_PATH ||
                        LINK_OF_PATH.has(path) ||
                        OWN_KIND_OF_PATH.has(path),
                },
            ],
        },
        id: 'mail-request-limit',
    } satisfies BetterAuthPlugin;
}

async function accountOf(
    context: GenericEndpointContext,
): Promise<null | string> {
    const session = await getSessionFromCtx(context, { disableRefresh: true });
    return session?.user.id ?? null;
}

async function approverOf({
    context: { secret },
    query,
}: GenericEndpointContext): Promise<null | string> {
    const { data } = tokenSchema.safeParse(query);
    if (data === undefined) return null;
    const approval = approvalSchema.safeParse(
        await verifyJWT<unknown>(data.token, secret),
    );
    return approval.data?.userId ?? null;
}

async function refusalOf(
    limit: null | RequestLimit,
    secondsUntilReset: MailDoor['secondsUntilReset'],
): Promise<APIError> {
    return limit === null
        ? new APIError('SERVICE_UNAVAILABLE', {
              code: AuthErrorCode.MailUnavailable,
              message: 'This site cannot send this email now.',
          })
        : new APIError(
              'TOO_MANY_REQUESTS',
              {
                  code: AuthErrorCode.TooManyMails,
                  message: 'Too many emails requested.',
              },
              { 'Retry-After': String(await secondsUntilReset(limit)) },
          );
}
