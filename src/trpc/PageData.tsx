'use client';

import {
    type DehydratedState,
    hydrate,
    HydrationBoundary,
    useQueryClient,
} from '@tanstack/react-query';
import { type ReactNode, useMemo } from 'react';

export function PageData({
    children,
    state,
}: {
    readonly children: ReactNode;
    readonly state: DehydratedState;
}) {
    const client = useQueryClient();
    const hydrated = useMemo(() => {
        const cache = client.getQueryCache();
        const unseen = state.queries.filter(
            ({ queryHash }) => cache.get(queryHash)?.getObserversCount() === 0,
        );
        hydrate(client, { queries: unseen });
        return state;
    }, [client, state]);
    return <HydrationBoundary state={hydrated}>{children}</HydrationBoundary>;
}
