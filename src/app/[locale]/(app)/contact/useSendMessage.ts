import { useState, useTransition } from 'react';

import type { ContactInput } from '~/lib/schemas/contact';

import { errorText } from '~/lib/i18n/ErrorText';

interface MessageSender {
    readonly failure: null | string;
    readonly forgetFailure: () => void;
    readonly isPending: boolean;
    readonly send: (input: ContactInput) => void;
}

export function useSendMessage({
    onRefused,
    onSent,
}: {
    readonly onRefused: () => void;
    readonly onSent: () => void;
}): MessageSender {
    const [failure, setFailure] = useState<null | string>(null);
    const [isPending, startTransition] = useTransition();
    const send = (input: ContactInput) => {
        setFailure(null);
        startTransition(async () => {
            const refusal = await sendMessage(input);
            if (refusal === null) {
                onSent();
                return;
            }
            setFailure(refusal);
            onRefused();
        });
    };
    return { failure, forgetFailure: () => setFailure(null), isPending, send };
}

async function sendMessage(input: ContactInput): Promise<null | string> {
    try {
        const { deliverMessage } = await import('./deliverMessage');
        return await deliverMessage(input);
    } catch {
        return errorText('contact.sendFailed');
    }
}
