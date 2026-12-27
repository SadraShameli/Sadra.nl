import type { ReactElement } from 'react';

import { Heading, Text } from 'react-email';

import type { TextContext } from '~/lib/i18n/Translator';

import { EmailLink, emailLinkLifetimeText } from '~/lib/auth/EmailLink';
import { EmailKind } from '~/lib/email/EmailKind';
import { EmailMessage } from '~/lib/email/message';
import { BaseEmail } from '~/lib/email/templates/base';
import { SITE_NAME } from '~/lib/site/siteName';
import { MailButton } from '~/server/email/mail-button';

export class EmailChangeConfirmationEmail extends EmailMessage {
    readonly subject: string;
    readonly to: string;

    constructor(
        private readonly text: TextContext<'email'>,
        to: string,
        private readonly newEmail: string,
        private readonly url: string,
        readonly kind: EmailKind = EmailKind.EmailChange,
    ) {
        super();
        this.subject = text.t('emailChange.subject', { site: SITE_NAME });
        this.to = to;
    }

    content(): ReactElement {
        return (
            <EmailChangeConfirmationTemplate
                newEmail={this.newEmail}
                text={this.text}
                url={this.url}
            />
        );
    }
}

function EmailChangeConfirmationTemplate({
    newEmail,
    text,
    url,
}: {
    newEmail: string;
    text: TextContext<'email'>;
    url: string;
}) {
    const { format, t } = text;
    return (
        <BaseEmail
            preview={t('emailChange.preview', { site: SITE_NAME })}
            text={text}
            title={t('emailChange.subject', { site: SITE_NAME })}
        >
            <Heading className="m-0 mb-4 font-serif text-3xl font-normal text-ink">
                {t('emailChange.title')}
            </Heading>
            <Text className="mt-0 mb-6 text-sm/6 text-ink-soft">
                {t('emailChange.body', {
                    lifetime: emailLinkLifetimeText(
                        format,
                        EmailLink.Verification,
                    ),
                    newEmail,
                })}
            </Text>
            <MailButton href={url}>{t('emailChange.button')}</MailButton>
            <Text className="mt-5 mb-0 text-xs text-ink-muted">
                {t('emailChange.ignore')}
            </Text>
        </BaseEmail>
    );
}
