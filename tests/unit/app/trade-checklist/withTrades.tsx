import { QueryClientProvider } from '@tanstack/react-query';
import { createTRPCClient, routerType } from '@trpc/client';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import type { ReactNode } from 'react';

import { recommendationSchema } from '~/lib/schemas/trading';
import type { AssessmentDetails } from '~/lib/trading/storedAssessment';
import type { AppRouter } from '~/server/api/root';
import { createQueryClient } from '~/trpc/query-client';
import { TRPCProvider } from '~/trpc/react';

type OpenedTrade = AssessmentDetails & {
    readonly id: string;
    readonly recommendation: string;
};

export function withTrades(
    view: ReactNode,
    trades: readonly OpenedTrade[] = [],
): ReactNode {
    const queryClient = createQueryClient();
    const trpcClient = createTRPCClient({
        links: [],
        router: routerType<AppRouter>(),
    });
    const api = createTRPCOptionsProxy<AppRouter>({
        client: trpcClient,
        queryClient,
    });
    for (const { id, recommendation, ...details } of trades)
        queryClient.setQueryData(api.trading.assessment.queryKey({ id }), {
            ...details,
            recommendation: recommendationSchema.parse(recommendation),
        });
    return (
        <QueryClientProvider client={queryClient}>
            <TRPCProvider queryClient={queryClient} trpcClient={trpcClient}>
                {view}
            </TRPCProvider>
        </QueryClientProvider>
    );
}
