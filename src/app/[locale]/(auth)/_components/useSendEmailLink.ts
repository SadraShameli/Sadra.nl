'use client';

import { useTranslations } from 'next-intl';

import { askAuth } from '~/lib/auth/askAuth';
import { EmailLink } from '~/lib/auth/EmailLink';
import { useAuthErrorText } from '~/lib/auth/useAuthErrorText';
import { withCaptcha } from '~/lib/captcha/captcha';
import { useMailLinkPath } from '~/lib/i18n/useMailLinkPath';
import { currentCallbackUrl } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';

import { withCurrentCallbackUrl } from './callbackLinks';
import { type PendingLink, savePendingEmail } from './pendingEmailStore';

type EmailLinkSender = (
    link: PendingLink,
    email: string,
    token: string,
) => Promise<null | string>;

type MailLinkPath = ReturnType<typeof useMailLinkPath>;

export function useSendEmailLink(): EmailLinkSender {
    const t = useTranslations('auth.sendLink');
    const authErrorText = useAuthErrorText();
    const mailLinkPath = useMailLinkPath();
    return async (link, email, token) => {
        const { error } = await requestEmail(link, email, token, mailLinkPath);
        if (error) return authErrorText(error, t('failed'));
        savePendingEmail({ email, link, sentAt: Date.now() });
        return null;
    };
}

function requestEmail(
    link: PendingLink,
    email: string,
    token: string,
    mailLinkPath: MailLinkPath,
) {
    switch (link) {
        case EmailLink.PasswordReset: {
            return askAuth((client) =>
                client.requestPasswordReset({
                    email,
                    redirectTo: mailLinkPath(
                        withCurrentCallbackUrl(routes.auth.resetPassword),
                    ),
                    ...withCaptcha(token),
                }),
            );
        }
        case EmailLink.SignIn: {
            return askAuth((client) =>
                client.signIn.magicLink({
                    callbackURL: mailLinkPath(currentCallbackUrl()),
                    email,
                    errorCallbackURL: mailLinkPath(
                        withCurrentCallbackUrl(routes.auth.error),
                    ),
                    ...withCaptcha(token),
                }),
            );
        }
        case EmailLink.Verification: {
            return askAuth((client) =>
                client.sendVerificationEmail({
                    callbackURL: mailLinkPath(currentCallbackUrl()),
                    email,
                    ...withCaptcha(token),
                }),
            );
        }
    }
}
