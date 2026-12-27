'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useLayoutEffect } from 'react';

import { type KnownSession, SESSION_QUERY } from '~/lib/auth/useSession';

export function SessionHydrator({
    session,
}: {
    readonly session: KnownSession;
}) {
    const queryClient = useQueryClient();
    useLayoutEffect(() => {
        queryClient.setQueryData(SESSION_QUERY.queryKey, session);
    }, [queryClient, session]);
    return null;
}
