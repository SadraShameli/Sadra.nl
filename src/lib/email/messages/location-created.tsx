import type { ReactElement } from 'react';

import { Heading, Text } from 'react-email';

import type { TextContext } from '~/lib/i18n/Translator';

import { EmailKind } from '~/lib/email/EmailKind';
import {
    NotificationEmail,
    notificationSettingsUrl,
} from '~/lib/email/NotificationEmail';
import { BaseEmail } from '~/lib/email/templates/base';
import { Written } from '~/server/email/written';

interface LocationCreatedTemplateProperties {
    locationId: number;
    locationName: string;
}

export class LocationCreatedEmail extends NotificationEmail {
    readonly kind = EmailKind.LocationCreated;
    readonly subject: string;
    readonly to: string;

    constructor(
        private readonly text: TextContext<'email'>,
        to: string,
        private readonly parameters: LocationCreatedTemplateProperties,
    ) {
        super();
        this.subject = text.t('location.subject');
        this.to = to;
    }

    content(): ReactElement {
        return (
            <LocationCreatedTemplate text={this.text} {...this.parameters} />
        );
    }
}

function LocationCreatedTemplate({
    locationId,
    locationName,
    text,
}: LocationCreatedTemplateProperties & { text: TextContext<'email'> }) {
    const { t } = text;
    return (
        <BaseEmail
            notificationSettingsUrl={notificationSettingsUrl()}
            preview={t('location.preview', { location: locationName })}
            text={text}
            title={t('location.subject')}
        >
            <Heading className="m-0 mb-4 font-serif text-3xl font-normal text-ink">
                {t('location.title')}
            </Heading>
            <Text className="mt-4 mb-0.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                {t('location.name')}
            </Text>
            <Written
                className="m-0 text-sm/snug text-ink-soft"
                text={locationName}
            />
            <Text className="mt-4 mb-0.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                {t('location.id')}
            </Text>
            <Text className="m-0 text-sm/snug text-ink-soft">{locationId}</Text>
        </BaseEmail>
    );
}
