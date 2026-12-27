'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

const SESSION_URL = '/api/auth/get-session';

const knownSessionSchema = z
    .object({ user: z.object({ id: z.string() }) })
    .nullable();

export type KnownSession = z.infer<typeof knownSessionSchema>;

export const SESSION_QUERY = queryOptions({
    queryFn: readKnownSession,
    queryKey: ['auth', 'session'],
    refetchOnWindowFocus: 'always',
    retry: false,
});

export function useSession() {
    const { data, error, isPending, refetch } = useQuery(SESSION_QUERY);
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
    const response = await fetch(SESSION_URL, { signal });
    if (!response.ok) {
        throw new Error(
            `The session could not be read: ${String(response.status)}`,
        );
    }
    return knownSessionSchema.parse(await response.json());
}
