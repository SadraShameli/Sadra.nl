import type {
    PayoutParameters,
    RulebookParameters,
} from '~/lib/prop-calculator/advisor/Rulebook';

import { documentedPayoutRequest } from '~/lib/prop-calculator/advisor/DocumentedPayoutRequest';
import {
    CENTS_PER_DOLLAR,
    dollars,
    type Dollars,
    type FirmAccountPolicy,
    type FirmId,
    fraction,
    type Fraction0to1,
    type Plan,
    tightestVerifiedCumulativeTrigger,
    type VerifiedCumulativeTrigger,
} from '~/lib/prop-calculator/core';

import type { EnginePolicy } from './EnginePolicy';

export function cappedFundedRisk(
    rulebook: RulebookParameters,
    maxRiskPerTrade: null | number,
): number {
    return cappedRisk(
        rulebook.funded.riskCents / CENTS_PER_DOLLAR,
        maxRiskPerTrade === null ? null : dollars(maxRiskPerTrade),
    );
}

export function cappedRisk(risk: number, cap: Dollars | null): number {
    return cap === null ? risk : Math.min(risk, cap);
}

export function documentedFundedRisk(
    rulebook: RulebookParameters,
    enginePolicy: EnginePolicy,
): number {
    return cappedFundedRisk(
        rulebook,
        enginePolicy.personalCaps?.maxRiskPerTrade ?? null,
    );
}

export function documentedFundedTakeProfit(
    rulebook: RulebookParameters,
    enginePolicy: EnginePolicy,
): number {
    const { funded } = rulebook;
    const riskCents =
        documentedFundedRisk(rulebook, enginePolicy) * CENTS_PER_DOLLAR;
    return (
        Math.round((riskCents * funded.takeProfitCents) / funded.riskCents) /
        CENTS_PER_DOLLAR
    );
}

export function documentedFundedTrades(
    rulebook: RulebookParameters,
    enginePolicy: EnginePolicy,
): number {
    const maxTrades = enginePolicy.personalCaps?.maxTradesPerDay ?? null;
    return maxTrades === null
        ? rulebook.funded.tradesPerDayMax
        : Math.min(rulebook.funded.tradesPerDayMax, maxTrades);
}

export function documentedLiveTransferHazard(
    rulebook: RulebookParameters,
    firm: FirmId,
): Fraction0to1 | undefined {
    const hazard = rulebook.liveTransfer.hazardPerPaidPayoutByFirm[firm];
    return hazard === undefined ? undefined : fraction(hazard);
}

export function resolveDocumentedPayoutRequestSize(
    plan: Plan,
    enginePolicy: EnginePolicy,
    payout: PayoutParameters,
): number {
    return documentedPayoutRequest(
        plan,
        enginePolicy.payoutRequestOverride,
        payout,
    ).effective;
}

export function resolveDocumentedPlan(
    plan: Plan,
    enginePolicy: EnginePolicy,
): Plan {
    const lifetimeCap = enginePolicy.lifetimePayoutCapOverride;
    return lifetimeCap === null
        ? plan
        : plan.withMaxLifetimePayouts(lifetimeCap);
}

export function resolveDocumentedRetainedCushion(
    enginePolicy: EnginePolicy,
    payout: PayoutParameters,
): number {
    return (
        enginePolicy.retainedCushionRequest ??
        payout.retainedCushionCents / CENTS_PER_DOLLAR
    );
}

export function verifiedCumulativeTriggerOf(
    accountPolicy: FirmAccountPolicy | undefined,
    plan: Plan,
): null | VerifiedCumulativeTrigger {
    return tightestVerifiedCumulativeTrigger(
        accountPolicy?.liveTriggersFor(plan) ?? [],
    );
}
