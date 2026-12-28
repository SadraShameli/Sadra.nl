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
    useMemo(() => {
        const cache = client.getQueryCache();
        const unseen = state.queries.filter(
            ({ queryHash }) => cache.get(queryHash)?.getObserversCount() === 0,
        );
        hydrate(client, { queries: unseen });
    }, [client, state]);
    return <HydrationBoundary state={state}>{children}</HydrationBoundary>;
}
