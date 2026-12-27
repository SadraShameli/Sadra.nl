import { useRef, useState, useTransition } from 'react';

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
    const isSending = useRef(false);
    const send = (input: ContactInput) => {
        if (isSending.current) return;
        isSending.current = true;
        setFailure(null);
        startTransition(async () => {
            const refusal = await sendMessage(input);
            isSending.current = false;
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

export async function preloadMessageForm(): Promise<void> {
    await Promise.allSettled([
        import('./deliverMessage'),
        import('~/lib/schemas/visitorFormResolvers'),
    ]);
}

async function sendMessage(input: ContactInput): Promise<null | string> {
    try {
        const { deliverMessage } = await import('./deliverMessage');
        return await deliverMessage(input);
    } catch {
        return errorText('contact.sendFailed');
    }
}
