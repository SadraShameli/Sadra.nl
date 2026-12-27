import type { ReactNode } from 'react';

import type { TextContext } from '~/lib/i18n/Translator';

import { getPublicSiteOrigin } from '~/lib/site/url';
import { MailLayout } from '~/server/email/mail-layout';

interface BaseEmailProperties {
    readonly children: ReactNode;
    readonly notificationSettingsUrl?: string;
    readonly preview: string;
    readonly text: TextContext<'email'>;
    readonly title: string;
}

export function BaseEmail({
    children,
    notificationSettingsUrl,
    preview,
    text: { format, t },
    title,
}: BaseEmailProperties) {
    return (
        <MailLayout
            details={{
                site: getPublicSiteOrigin(),
                ...(notificationSettingsUrl !== undefined && {
                    settings: {
                        href: notificationSettingsUrl,
                        label: t('layout.manageNotifications'),
                    },
                }),
            }}
            direction="ltr"
            language={format.locale}
            preview={preview}
            title={title}
        >
            {children}
        </MailLayout>
    );
}
