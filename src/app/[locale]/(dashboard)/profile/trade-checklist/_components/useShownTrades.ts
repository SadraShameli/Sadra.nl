'use client';

import { useOptimistic } from 'react';

import type { TradeOutcome, TradeSummary } from '~/lib/trading/JournalEntry';

export type ShowOutcome = (id: string, outcome: TradeOutcome) => void;

export interface Trades<Trade extends TradeSummary> {
    readonly history: readonly Trade[];
    readonly total: number;
}

export function useShownTrades<Trade extends TradeSummary>(
    stored: Trades<Trade>,
) {
    type Change = (trades: Trades<Trade>) => Trades<Trade>;
    const [shown, change] = useOptimistic(
        stored,
        (current: Trades<Trade>, apply: Change) => apply(current),
    );
    const showOutcome: ShowOutcome = (id, outcome) =>
        change(({ history, total }) => ({
            history: history.map((trade) =>
                trade.id === id ? { ...trade, ...outcome } : trade,
            ),
            total,
        }));
    return { change, shown, showOutcome };
}
