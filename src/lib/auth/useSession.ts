'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import type { z } from 'zod';

import { useIsClient } from '~/components/useIsClient';
import type { knownSessionSchema } from '~/lib/auth/knownSession';
import { errorText } from '~/lib/i18n/ErrorText';

const SESSION_URL = '/api/auth/get-session?disableRefresh=true';

export type KnownSession = z.infer<typeof knownSessionSchema>;

export const SESSION_QUERY = queryOptions({
    queryFn: readKnownSession,
    queryKey: ['auth', 'session'],
    retry: false,
    staleTime: Infinity,
});

export function useSession() {
    const isHydrated = useIsClient();
    const { data, error, isPending, refetch } = useQuery(SESSION_QUERY);
    if (!isHydrated)
        return { data: null, error: null, isPending: true, refetch };
    return {
        data: data ?? null,
        error: data === undefined ? error : null,
        isPending,
        refetch,
    };
}

async function readKnownSession({
    signal,
}: {
    readonly signal: AbortSignal;
}): Promise<KnownSession> {
    try {
        const [response, shapes] = await Promise.all([
            fetch(SESSION_URL, { signal }),
            import('~/lib/auth/knownSession'),
        ]);
        return shapes.knownSessionSchema.parse(await response.json());
    } catch (error) {
        throw new Error(errorText('trpc.unreachable'), { cause: error });
    }
}
