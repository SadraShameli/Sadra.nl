import type { UncertainValue } from '~/lib/prop-calculator/stats';

import {
    valueGap,
    type ValueResult,
    type ValueResultKind,
    withCashAdded,
} from './ValueEstimate';

export interface TradeValueSwingResult {
    readonly afterLoss: ValueResult;
    readonly afterLossBusted: boolean;
    readonly afterLossRebuyLagDays: null | number;
    readonly afterWin: ValueResult;
    readonly deltaLoss: UncertainValue;
    readonly deltaWin: UncertainValue;
    readonly kind: ValueResultKind.Swing;
    readonly now: ValueResult;
    readonly winProbability: number;
}

export function netOfReplacementFee(
    swing: TradeValueSwingResult,
    replacementFee: number,
): TradeValueSwingResult {
    if (!swing.afterLossBusted) return swing;
    const afterLoss = withCashAdded(swing.afterLoss, 0 - replacementFee);
    return {
        ...swing,
        afterLoss,
        deltaLoss: valueGap(swing.now, afterLoss),
    };
}
