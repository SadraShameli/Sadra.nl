'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { useIsClient } from '~/components/useIsClient';
import { errorText } from '~/lib/i18n/ErrorText';

const SESSION_URL = '/api/auth/get-session?disableRefresh=true';

const knownSessionSchema = z
    .object({ user: z.object({ id: z.string() }) })
    .nullable();

export type KnownSession = z.infer<typeof knownSessionSchema>;

export const SESSION_QUERY = queryOptions({
    queryFn: readKnownSession,
    queryKey: ['auth', 'session'],
    retry: false,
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
        const response = await fetch(SESSION_URL, { signal });
        return knownSessionSchema.parse(await response.json());
    } catch (error) {
        throw new Error(errorText('trpc.unreachable'), { cause: error });
    }
}
