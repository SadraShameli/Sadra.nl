'use client';

import { useQueryClient } from '@tanstack/react-query';

import { useTRPC } from '~/trpc/react';

export function useTradesChanged() {
    const api = useTRPC();
    const queryClient = useQueryClient();
    return (recordedId?: string) => {
        void queryClient.invalidateQueries(api.propAccounts.edge.pathFilter());
        if (recordedId !== undefined)
            void queryClient.invalidateQueries(
                api.trading.assessment.queryFilter({ id: recordedId }),
            );
    };
}
