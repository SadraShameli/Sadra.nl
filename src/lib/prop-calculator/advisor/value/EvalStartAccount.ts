import type { ReconstructedFundedOrEvalAccount } from '~/lib/prop-calculator/advisor/ReconstructedAccount';

import { NO_PENDING_PAYOUT_COUNTS } from '~/lib/prop-calculator/advisor';
import { type Plan, TradingPhase } from '~/lib/prop-calculator/core';

export function evalStartAccount(plan: Plan): ReconstructedFundedOrEvalAccount {
    const state = plan.initialState();
    return {
        assumptions: [],
        contractLimit: null,
        cushion: state.balance - state.threshold,
        fundedTracker: null,
        kind: TradingPhase.Eval,
        ...NO_PENDING_PAYOUT_COUNTS,
        plan,
        resolvedDailyLossLimit: null,
        state,
    };
}
