'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { withCurrentCallbackUrl } from '~/app/[locale]/(auth)/_components/callbackLinks';
import { useSendEmailLink } from '~/app/[locale]/(auth)/_components/useSendEmailLink';
import { useCaptcha } from '~/components/captcha/useCaptcha';
import { ObjectCardNotice } from '~/components/ObjectCardNotice';
import { Button } from '~/components/ui/button';
import { EmailLink } from '~/lib/auth/EmailLink';
import { CAPTCHA_ACTION_OF_LINK } from '~/lib/captcha/captcha';
import { useRouter } from '~/lib/i18n/navigation';
import { routes } from '~/lib/site/routes';

export function UnverifiedNotice({
    email,
    onFailure,
    onSend,
}: {
    readonly email: string;
    readonly onFailure: (failure: string) => void;
    readonly onSend: () => void;
}) {
    const t = useTranslations('auth');
    const router = useRouter();
    const sendEmailLink = useSendEmailLink();
    const [isPending, startTransition] = useTransition();
    const link = EmailLink.Verification;
    const captcha = useCaptcha(CAPTCHA_ACTION_OF_LINK[link]);
    const send = () => {
        const token = captcha.take();
        if (token === null) return;
        onSend();
        startTransition(async () => {
            const failure = await sendEmailLink(link, email, token);
            if (failure === null) {
                router.push(
                    withCurrentCallbackUrl(routes.auth.verifyRequest, { link }),
                );
            } else onFailure(failure);
        });
    };
    return (
        <ObjectCardNotice>
            {t('unverified.message')}
            <Button
                disabled={isPending}
                onClick={send}
                type="button"
                variant="link"
            >
                {t(isPending ? 'sendLink.sendingLink' : 'unverified.send')}
            </Button>
            {captcha.widget}
        </ObjectCardNotice>
    );
}
