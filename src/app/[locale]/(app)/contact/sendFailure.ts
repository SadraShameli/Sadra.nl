import { isTRPCClientError } from '@trpc/client';

import { errorText } from '~/lib/i18n/ErrorText';
import type { AppRouter } from '~/server/api/root';

export function sendFailure(error: unknown): string {
    return isTRPCClientError<AppRouter>(error) &&
        (error.data?.code === 'TOO_MANY_REQUESTS' ||
            error.data?.code === 'FORBIDDEN')
        ? error.message
        : errorText('contact.sendFailed');
}
