'use client';

import { useQueryClient } from '@tanstack/react-query';

import { useTRPC } from '~/trpc/react';

export enum PropChange {
    AccountState = 'account-state',
    Anything = 'anything',
    BalanceAdded = 'balance-added',
    BalanceEdited = 'balance-edited',
    BalanceRemoved = 'balance-removed',
    CopyGroup = 'copy-group',
    CopyGroupMember = 'copy-group-member',
    CopyGroupRemoved = 'copy-group-removed',
    Decision = 'decision',
    Fee = 'fee',
    FirmEngagement = 'firm-engagement',
    FirmStatement = 'firm-statement',
    Payout = 'payout',
    Review = 'review',
    Round = 'round',
    RoundClosed = 'round-closed',
    Rulebook = 'rulebook',
    Transfer = 'transfer',
    Violation = 'violation',
}

type PropAccountsApi = ReturnType<typeof useTRPC>['propAccounts'];

export function useRefreshAfter(): (change: PropChange) => Promise<unknown> {
    const { propAccounts } = useTRPC();
    const queryClient = useQueryClient();
    return (change) =>
        Promise.all(
            touchedBy(propAccounts, change).map((touched) =>
                queryClient.invalidateQueries(touched.pathFilter()),
            ),
        );
}

function touchedBy(
    api: PropAccountsApi,
    change: PropChange,
): readonly Pick<PropAccountsApi, 'pathFilter'>[] {
    switch (change) {
        case PropChange.AccountState: {
            return [api.account, api.event, api.review];
        }
        case PropChange.Anything: {
            return [api];
        }
        case PropChange.BalanceAdded: {
            return [api.snapshot, api.dpAdvice];
        }
        case PropChange.BalanceEdited: {
            return [api.snapshot, api.dpAdvice, api.event];
        }
        case PropChange.BalanceRemoved: {
            return [api.snapshot, api.dpAdvice, api.event, api.decision];
        }
        case PropChange.CopyGroup: {
            return [api.copyGroup];
        }
        case PropChange.CopyGroupMember: {
            return [api.account, api.event];
        }
        case PropChange.CopyGroupRemoved: {
            return [api.copyGroup, api.account, api.event];
        }
        case PropChange.Decision: {
            return [api.decision];
        }
        case PropChange.Fee: {
            return [api.fee, api.bankroll.summary];
        }
        case PropChange.FirmEngagement: {
            return [api.firmEngagement];
        }
        case PropChange.FirmStatement: {
            return [api.firmStatement];
        }
        case PropChange.Payout: {
            return [api.payout, api.bankroll.summary, api.dpAdvice];
        }
        case PropChange.Review: {
            return [api.snapshot, api.dpAdvice, api.decision];
        }
        case PropChange.Round: {
            return [api.round, api.account, api.event];
        }
        case PropChange.RoundClosed: {
            return [api.round];
        }
        case PropChange.Rulebook: {
            return [api.rulebook, api.edge];
        }
        case PropChange.Transfer: {
            return [api.bankroll];
        }
        case PropChange.Violation: {
            return [api.violation];
        }
    }
}
