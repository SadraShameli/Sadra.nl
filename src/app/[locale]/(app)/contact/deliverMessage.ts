import type { ContactInput } from '~/lib/schemas/contact';

import { errorText } from '~/lib/i18n/ErrorText';
import { createBrowserClient } from '~/trpc/browserClient';

import { sendFailure } from './sendFailure';

export async function deliverMessage(
    input: ContactInput,
): Promise<null | string> {
    const client = createBrowserClient(errorText('trpc.unreachable'));
    try {
        await client.contact.send.mutate(input);
        return null;
    } catch (error) {
        return sendFailure(error);
    }
}
