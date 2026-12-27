import type { ReconstructedFundedOrEvalAccount } from '~/lib/prop-calculator/advisor/ReconstructedAccount';
import type { SimStart } from '~/lib/prop-calculator/simulator';

import { fundedCycleSeedFromTracker } from '~/lib/prop-calculator/advisor/FundedCycleSeedFromTracker';
import { type Plan, TradingPhase } from '~/lib/prop-calculator/core';

export function startStateOf(
    plan: Plan,
    account: ReconstructedFundedOrEvalAccount,
): SimStart {
    if (account.kind === TradingPhase.Eval) {
        return { phase: TradingPhase.Eval, state: account.state };
    }
    if (account.fundedTracker === null) {
        throw new Error(
            'valueAtState: a funded account needs its funded cycle tracker',
        );
    }
    return {
        phase: TradingPhase.Funded,
        seed: fundedCycleSeedFromTracker(
            plan,
            account.state,
            account.fundedTracker,
        ),
        state: account.state,
    };
}
