import type { BetterAuthOptions } from 'better-auth';
import type { magicLink } from 'better-auth/plugins';

import type { CodeEmailLink } from '~/lib/auth/mailProofs';

import { isEmailChangeToken } from '~/lib/auth/emailChangeToken';
import { EMAIL_LINK_LIFETIME_SECONDS, EmailLink } from '~/lib/auth/EmailLink';

export interface SignUpProof {
    readonly at: Date;
    readonly code: string;
}

type ProofKeeper = (
    link: CodeEmailLink,
    email: string,
    token: string,
    keep: (code: string) => Promise<boolean>,
) => Promise<void>;

type SignInEmailSender = (
    to: string,
    url: string,
    code: string,
    request: Request | undefined,
) => Promise<boolean>;

type VerificationEmailSender = (
    to: string,
    url: string,
    signUp: null | SignUpProof,
    request: Request | undefined,
) => Promise<boolean>;

export function authEmailVerificationOptions(
    withProof: ProofKeeper,
    send: VerificationEmailSender,
    mayMailNewAddress: (address: string) => Promise<boolean>,
) {
    return {
        autoSignInAfterVerification: true,
        expiresIn: EMAIL_LINK_LIFETIME_SECONDS[EmailLink.Verification],
        sendOnSignUp: true,
        sendVerificationEmail: async ({ token, url, user }, request) => {
            const { createdAt: at, email } = user;
            if (isEmailChangeToken(token)) {
                if (await mayMailNewAddress(email)) {
                    await send(email, url, null, request);
                }
                return;
            }
            await withProof(EmailLink.Verification, email, token, (code) =>
                send(email, url, { at, code }, request),
            );
        },
    } satisfies BetterAuthOptions['emailVerification'];
}

export function authMagicLinkOptions(
    withProof: ProofKeeper,
    send: SignInEmailSender,
) {
    return {
        expiresIn: EMAIL_LINK_LIFETIME_SECONDS[EmailLink.SignIn],
        sendMagicLink: ({ email, token, url }, context) =>
            withProof(EmailLink.SignIn, email, token, (code) =>
                send(email, url, code, context?.request),
            ),
    } satisfies Parameters<typeof magicLink>[0];
}
