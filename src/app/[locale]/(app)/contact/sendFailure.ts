import { isTRPCClientError } from '@trpc/client';

import type { AppRouter } from '~/server/api/root';

import { errorText } from '~/lib/i18n/ErrorText';

export function sendFailure(error: unknown): string {
    return isTRPCClientError<AppRouter>(error) &&
        error.data?.code === 'TOO_MANY_REQUESTS'
        ? error.message
        : errorText('contact.sendFailed');
}
