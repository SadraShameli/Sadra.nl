'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { errorText } from '~/lib/i18n/ErrorText';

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
    try {
        const response = await fetch(SESSION_URL, { signal });
        return knownSessionSchema.parse(await response.json());
    } catch (error) {
        throw new Error(errorText('trpc.unreachable'), { cause: error });
    }
}
