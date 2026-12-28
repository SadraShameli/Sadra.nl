'use client';

import { useTRPC } from '~/trpc/react';

export function useTradeDetails() {
    const api = useTRPC();
    return (id: string) =>
        api.trading.assessment.queryOptions(
            { id },
            { gcTime: Infinity, staleTime: Infinity },
        );
}
