import type { ReactElement } from 'react';

import { Heading, Text } from 'react-email';

import type { TextContext } from '~/lib/i18n/Translator';

import {
    emailCodeLifetimeText,
    EmailLink,
    emailLinkLifetimeText,
} from '~/lib/auth/EmailLink';
import { EmailKind } from '~/lib/email/EmailKind';
import { EmailMessage } from '~/lib/email/message';
import { BaseEmail } from '~/lib/email/templates/base';
import { SITE_NAME } from '~/lib/site/siteName';
import { MailButton } from '~/server/email/mail-button';
import { MailCode } from '~/server/email/mail-code';

export class MagicLinkEmail extends EmailMessage {
    readonly subject: string;
    readonly to: string;

    constructor(
        private readonly text: TextContext<'email'>,
        to: string,
        private readonly url: string,
        private readonly code: string,
        readonly kind:
            | EmailKind.MagicLink
            | EmailKind.NewcomerMagicLink = EmailKind.MagicLink,
    ) {
        super();
        this.subject = text.t('magicLink.subject', { site: SITE_NAME });
        this.to = to;
    }

    content(): ReactElement {
        return (
            <MagicLinkTemplate
                code={this.code}
                text={this.text}
                url={this.url}
            />
        );
    }
}

function MagicLinkTemplate({
    code,
    text,
    url,
}: {
    code: string;
    text: TextContext<'email'>;
    url: string;
}) {
    const { format, t } = text;
    return (
        <BaseEmail
            preview={t('magicLink.preview', { site: SITE_NAME })}
            text={text}
            title={t('magicLink.subject', { site: SITE_NAME })}
        >
            <Heading className="m-0 mb-4 font-serif text-3xl font-normal text-ink">
                {t('magicLink.subject', { site: SITE_NAME })}
            </Heading>
            <Text className="mt-0 mb-6 text-sm/6 text-ink-soft">
                {t('magicLink.body', {
                    lifetime: emailLinkLifetimeText(format, EmailLink.SignIn),
                })}
            </Text>
            <MailButton href={url}>{t('magicLink.button')}</MailButton>
            <MailCode
                code={code}
                note={t('layout.codeExpiry', {
                    lifetime: emailCodeLifetimeText(format),
                })}
                prompt={t('magicLink.codePrompt')}
            />
            <Text className="mt-5 mb-0 text-xs text-ink-muted">
                {t('layout.ignore')}
            </Text>
        </BaseEmail>
    );
}
