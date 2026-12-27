import {
    CENTS_PER_DOLLAR,
    dollars,
    type Dollars,
} from '~/lib/prop-calculator/core';

import { RetainedCushionBasis } from './PayoutRequestDecision';
import {
    HARD_RULE_2_MIN_RETAINED_CUSHION_DOLLARS,
    type RulebookParameters,
} from './Rulebook';

export interface RetainedCushionResolution {
    readonly amount: Dollars;
    readonly basis: RetainedCushionBasis;
}

export function fundedRetainedCushionResolution(
    rulebook: RulebookParameters,
    personal = 0,
): RetainedCushionResolution {
    const rulebookCushion =
        rulebook.payout.retainedCushionCents / CENTS_PER_DOLLAR;
    const hardFloor = rulebook.payout.allowBelowHardRule2
        ? 0
        : HARD_RULE_2_MIN_RETAINED_CUSHION_DOLLARS;
    const amount = Math.max(hardFloor, rulebookCushion, personal);
    const basis =
        personal === amount && personal > 0
            ? RetainedCushionBasis.PersonalOverride
            : rulebookCushion === amount
              ? RetainedCushionBasis.RulebookSize
              : RetainedCushionBasis.HardRule2Default;
    return { amount: dollars(amount), basis };
}
