import { useQueryClient } from '@tanstack/react-query';

import { useTRPC } from '~/trpc/react';

export function useRefreshRules(credentialId: string): () => Promise<void> {
    const { rules, transactions } = useTRPC().accounting;
    const queryClient = useQueryClient();
    return async () => {
        await Promise.all([
            queryClient.invalidateQueries(
                rules.list.queryFilter({ credentialId }),
            ),
            queryClient.invalidateQueries(transactions.list.pathFilter()),
        ]);
    };
}
