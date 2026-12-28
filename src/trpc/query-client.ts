import {
    defaultShouldDehydrateQuery,
    QueryClient,
} from '@tanstack/react-query';
import { isTRPCClientError } from '@trpc/client';
import SuperJSON from 'superjson';

import type { AppRouter } from '~/server/api/root';

const MAX_RETRIES = 3;
const PROVIDER_QUERY_KEYS = [
    [['accounting', 'fieldOptions']],
    [['accounting', 'ledgers']],
    [['accounting', 'mutations']],
    [['accounting', 'taxCodes']],
    [['accounting', 'transactions']],
    [['accounting', 'visualizations']],
];
const TEMPORARY_CLIENT_STATUSES: ReadonlySet<number> = new Set([408, 429]);

export function createQueryClient(): QueryClient {
    const client = new QueryClient({
        defaultOptions: {
            dehydrate: {
                serializeData: SuperJSON.serialize,
                shouldDehydrateQuery: (query) =>
                    defaultShouldDehydrateQuery(query) ||
                    query.state.status === 'pending',
            },
            hydrate: {
                deserializeData: SuperJSON.deserialize,
            },
            queries: {
                refetchOnWindowFocus: false,
                retry: (failureCount, error) =>
                    typeof window !== 'undefined' &&
                    failureCount < MAX_RETRIES &&
                    !isRefusedForGood(error),
                staleTime: 30 * 1000,
            },
        },
    });
    for (const queryKey of PROVIDER_QUERY_KEYS)
        client.setQueryDefaults(queryKey, {
            refetchOnMount: ({ state }) => state.isInvalidated,
        });
    return client;
}

function isRefusedForGood(error: Error): boolean {
    if (!isTRPCClientError<AppRouter>(error)) return false;
    const status = error.data?.httpStatus;
    return (
        status !== undefined &&
        status >= 400 &&
        status < 500 &&
        !TEMPORARY_CLIENT_STATUSES.has(status)
    );
}
