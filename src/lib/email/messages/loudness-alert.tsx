import type { ReactElement } from 'react';

import { Heading, Text } from 'react-email';

import type { TextContext } from '~/lib/i18n/Translator';

import { EmailKind } from '~/lib/email/EmailKind';
import {
    ALL_FRACTION_DIGITS,
    NotificationEmail,
    notificationSettingsUrl,
} from '~/lib/email/NotificationEmail';
import { BaseEmail } from '~/lib/email/templates/base';
import { Written } from '~/server/email/written';

interface LoudnessAlertTemplateProperties {
    deviceName?: string | undefined;
    locationName?: string | undefined;
    threshold: number;
    value: number;
}

export class LoudnessAlertEmail extends NotificationEmail {
    readonly kind = EmailKind.LoudnessAlert;
    readonly subject: string;
    readonly to: string;

    constructor(
        private readonly text: TextContext<'email'>,
        to: string,
        private readonly parameters: LoudnessAlertTemplateProperties,
    ) {
        super();
        this.subject = text.t('loudness.subject');
        this.to = to;
    }

    content(): ReactElement {
        return <LoudnessAlertTemplate text={this.text} {...this.parameters} />;
    }
}

function LoudnessAlertTemplate({
    deviceName = '-',
    locationName = '-',
    text,
    threshold,
    value,
}: LoudnessAlertTemplateProperties & { text: TextContext<'email'> }) {
    const { format, t } = text;
    return (
        <BaseEmail
            notificationSettingsUrl={notificationSettingsUrl()}
            preview={t('loudness.preview', {
                threshold: format.number(threshold, ALL_FRACTION_DIGITS),
                value: format.number(value, ALL_FRACTION_DIGITS),
            })}
            text={text}
            title={t('loudness.subject')}
        >
            <Heading className="m-0 mb-4 font-serif text-3xl font-normal text-ink">
                {t('loudness.title')}
            </Heading>
            <Text className="mt-0 mb-5 inline-block rounded bg-surface-high px-2.5 py-1 text-sm font-semibold text-danger">
                {t('loudness.alert')}
            </Text>
            <Text className="mt-4 mb-0.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                {t('loudness.measured')}
            </Text>
            <Text className="m-0 text-sm/snug font-semibold text-danger">
                {format.number(value, ALL_FRACTION_DIGITS)}
            </Text>
            <Text className="mt-4 mb-0.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                {t('loudness.threshold')}
            </Text>
            <Text className="m-0 text-sm/snug text-ink-soft">
                {format.number(threshold, ALL_FRACTION_DIGITS)}
            </Text>
            <Text className="mt-4 mb-0.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                {t('labels.device')}
            </Text>
            <Written
                className="m-0 text-sm/snug text-ink-soft"
                text={deviceName}
            />
            <Text className="mt-4 mb-0.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                {t('labels.location')}
            </Text>
            <Written
                className="m-0 text-sm/snug text-ink-soft"
                text={locationName}
            />
        </BaseEmail>
    );
}
