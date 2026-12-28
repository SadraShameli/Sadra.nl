import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createTRPCClient, routerType } from '@trpc/client';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    PropChange,
    useRefreshAfter,
} from '~/app/[locale]/(dashboard)/profile/prop-calculator/accounts/_components/useRefreshAfter';
import type { AppRouter } from '~/server/api/root';
import { TRPCProvider } from '~/trpc/react';

const QUERIES = [
    'account.list',
    'bankroll.list',
    'bankroll.summary',
    'copyGroup.list',
    'decision.list',
    'dpAdvice.listForAccount',
    'edge.summary',
    'event.list',
    'externalFirm.list',
    'fee.list',
    'firmEngagement.list',
    'firmStatement.list',
    'payout.list',
    'review.stagesOn',
    'round.list',
    'rulebook.get',
    'scenario.list',
    'snapshot.listForAccount',
    'violation.list',
] as const;

const TOUCHED: Readonly<Record<PropChange, readonly string[]>> = {
    [PropChange.AccountState]: [
        'account.list',
        'event.list',
        'review.stagesOn',
    ],
    [PropChange.Anything]: QUERIES,
    [PropChange.BalanceAdded]: [
        'dpAdvice.listForAccount',
        'snapshot.listForAccount',
    ],
    [PropChange.BalanceEdited]: [
        'dpAdvice.listForAccount',
        'event.list',
        'snapshot.listForAccount',
    ],
    [PropChange.BalanceRemoved]: [
        'decision.list',
        'dpAdvice.listForAccount',
        'event.list',
        'snapshot.listForAccount',
    ],
    [PropChange.CopyGroup]: ['copyGroup.list'],
    [PropChange.CopyGroupMember]: ['account.list', 'event.list'],
    [PropChange.CopyGroupRemoved]: [
        'account.list',
        'copyGroup.list',
        'event.list',
    ],
    [PropChange.Decision]: ['decision.list'],
    [PropChange.Fee]: ['bankroll.summary', 'fee.list'],
    [PropChange.FirmEngagement]: ['firmEngagement.list'],
    [PropChange.FirmStatement]: ['firmStatement.list'],
    [PropChange.Payout]: [
        'bankroll.summary',
        'dpAdvice.listForAccount',
        'payout.list',
    ],
    [PropChange.Review]: [
        'decision.list',
        'dpAdvice.listForAccount',
        'snapshot.listForAccount',
    ],
    [PropChange.Round]: ['account.list', 'event.list', 'round.list'],
    [PropChange.RoundClosed]: ['round.list'],
    [PropChange.Rulebook]: ['edge.summary', 'rulebook.get'],
    [PropChange.Transfer]: ['bankroll.list', 'bankroll.summary'],
    [PropChange.Violation]: ['violation.list'],
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
});

it.each(Object.values(PropChange))(
    'asks again only for what a change of %s touches',
    async (change) => {
        const queryClient = new QueryClient();
        const keyOf = (name: string) => [['propAccounts', ...name.split('.')]];
        for (const name of QUERIES) queryClient.setQueryData(keyOf(name), []);
        let refreshAfter: ReturnType<typeof useRefreshAfter> | undefined;

        function Probe() {
            refreshAfter = useRefreshAfter();
            return null;
        }

        act(() =>
            root.render(
                <QueryClientProvider client={queryClient}>
                    <TRPCProvider
                        queryClient={queryClient}
                        trpcClient={createTRPCClient({
                            links: [],
                            router: routerType<AppRouter>(),
                        })}
                    >
                        <Probe />
                    </TRPCProvider>
                </QueryClientProvider>,
            ),
        );
        await refreshAfter?.(change);
        expect(
            QUERIES.filter(
                (name) => queryClient.getQueryState(keyOf(name))?.isInvalidated,
            ),
        ).toEqual(TOUCHED[change]);
    },
);
