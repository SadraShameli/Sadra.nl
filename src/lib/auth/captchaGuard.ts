import type { BetterAuthPlugin, GenericEndpointContext } from 'better-auth';
import {
    APIError,
    createAuthMiddleware,
    getSessionFromCtx,
} from 'better-auth/api';
import { z } from 'zod';

import { AuthErrorCode } from '~/lib/auth/AuthErrorCode';
import { CAPTCHA_HEADER, CaptchaAction } from '~/lib/captcha/captcha';
import { CaptchaVerdict, verifyCaptcha } from '~/lib/captcha/verifyCaptcha';

const RESET_PATH = '/request-password-reset';
const ACTION_OF_PATH: ReadonlyMap<string, CaptchaAction> = new Map([
    [RESET_PATH, CaptchaAction.PasswordReset],
    ['/send-verification-email', CaptchaAction.VerificationEmail],
    ['/sign-in/email', CaptchaAction.SignIn],
    ['/sign-in/magic-link', CaptchaAction.EmailLink],
    ['/sign-up/email', CaptchaAction.SignUp],
]);

const addressSchema = z.object({ email: z.string() });

// Better Auth's own captcha plugin checks one action per instance, and cannot
// let the reset through that the profile page asks for.
export function captchaGuard() {
    return {
        hooks: {
            before: [
                {
                    handler: createAuthMiddleware(async (context) => {
                        const { path, request } = context;
                        const action = ACTION_OF_PATH.get(path);
                        if (!request || action === undefined) return;
                        if (path === RESET_PATH && (await isOwnReset(context)))
                            return;
                        const verdict = await verifyCaptcha(
                            request.headers.get(CAPTCHA_HEADER),
                            action,
                            request.headers,
                        );
                        if (verdict === CaptchaVerdict.Refused) {
                            throw new APIError('FORBIDDEN', {
                                code: AuthErrorCode.CaptchaFailed,
                                message: 'The security check failed.',
                            });
                        }
                        if (verdict === CaptchaVerdict.Unreachable) {
                            throw new APIError('SERVICE_UNAVAILABLE', {
                                code: AuthErrorCode.CaptchaUnavailable,
                                message:
                                    'The security check cannot be reached.',
                            });
                        }
                    }),
                    matcher: ({ path = '' }) => ACTION_OF_PATH.has(path),
                },
            ],
        },
        id: 'captcha-guard',
    } satisfies BetterAuthPlugin;
}

async function isOwnReset(context: GenericEndpointContext): Promise<boolean> {
    const { data } = addressSchema.safeParse(context.body);
    if (data === undefined) return false;
    const session = await getSessionFromCtx(context, { disableRefresh: true });
    return session?.user.email.toLowerCase() === data.email.toLowerCase();
}
