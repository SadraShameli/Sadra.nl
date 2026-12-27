import type { ReactElement } from 'react';

import { Heading, Text } from 'react-email';

import { EmailKind } from '~/lib/email/EmailKind';
import { EmailMessage } from '~/lib/email/message';
import { OWNER_TEXT } from '~/lib/email/ownerText';
import { BaseEmail } from '~/lib/email/templates/base';
import { Written } from '~/server/email/written';

const SUBJECT = 'New sign-up';

interface SignUpNotificationTemplateProperties {
    email: string;
    name: null | string | undefined;
}

export class SignUpNotificationEmail extends EmailMessage {
    readonly kind = EmailKind.SignUpNotification;
    readonly subject = SUBJECT;
    readonly to: string;

    constructor(
        to: string,
        private readonly email: string,
        private readonly name: null | string | undefined,
    ) {
        super();
        this.to = to;
    }

    content(): ReactElement {
        return (
            <SignUpNotificationTemplate email={this.email} name={this.name} />
        );
    }
}

function SignUpNotificationTemplate({
    email,
    name,
}: SignUpNotificationTemplateProperties) {
    return (
        <BaseEmail
            preview={`${SUBJECT}: ${email}`}
            text={OWNER_TEXT}
            title={SUBJECT}
        >
            <Heading className="m-0 mb-4 font-serif text-3xl font-normal text-ink">
                {SUBJECT}
            </Heading>
            <Text className="mt-4 mb-0.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                Email
            </Text>
            <Text className="m-0 text-sm/snug text-ink-soft">{email}</Text>
            {name && (
                <>
                    <Text className="mt-4 mb-0.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                        Name
                    </Text>
                    <Written
                        className="m-0 text-sm/snug text-ink-soft"
                        text={name}
                    />
                </>
            )}
        </BaseEmail>
    );
}
