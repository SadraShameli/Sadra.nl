import type { ReactElement } from 'react';

import type { EmailKind } from '~/lib/email/EmailKind';

export abstract class EmailMessage {
    abstract readonly kind: EmailKind;
    readonly id: string | undefined = undefined;
    readonly replyTo: null | string = null;
    abstract readonly subject: string;
    abstract readonly to: string;

    abstract content(): ReactElement;

    headers(): Readonly<Record<string, string>> {
        return {};
    }
}
