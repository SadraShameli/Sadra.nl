import {
    type CumulativePayoutTriggerAssumption,
    cumulativePayoutTriggerAssumption,
    type CumulativePayoutTriggerInputs,
} from '~/lib/prop-calculator/advisor/Assumption';
import {
    fundedStopRuleToDayStopRule,
    type RulebookParameters,
} from '~/lib/prop-calculator/advisor/Rulebook';
import { SizingStage } from '~/lib/prop-calculator/advisor/SizingStage';
import {
    computedDayPolicy,
    type DayPolicy,
    DayStopRuleKind,
    flatDayPolicy,
    PayoutRequestPolicy,
    type Plan,
    policySizingOf,
    RungSizing,
    serializePlanId,
    TradingPhase,
} from '~/lib/prop-calculator/core';
import { findFirm } from '~/lib/prop-calculator/firms';
import {
    SIM_INPUTS_REFUSAL_PREFIX,
    type SimInputs,
    simInputsSizingIssue,
} from '~/lib/prop-calculator/simulator';

import { documentedDayRisk } from './DocumentedDayRisk';
import {
    type DocumentedPolicySpec,
    documentedPolicySpecSchema,
} from './DocumentedPolicySpec';
import {
    documentedFundedRisk,
    documentedFundedTrades,
    documentedLiveTransferHazard,
    resolveDocumentedPayoutRequestSize,
    resolveDocumentedPlan,
    resolveDocumentedRetainedCushion,
    verifiedCumulativeTriggerOf,
} from './documentedTerms';
import { type EnginePolicy, hasDayLimits } from './EnginePolicy';

export interface DocumentedDayPolicies {
    evalDayPolicy: DayPolicy;
    fundedDayPolicy: DayPolicy;
}

export function buildDocumentedDayPolicies(
    plan: Plan,
    rulebook: RulebookParameters,
    enginePolicy: EnginePolicy,
): DocumentedDayPolicies {
    const { funded, strategy } = rulebook;
    const fundedStopRule = fundedStopRuleToDayStopRule(funded.stopRule);
    return {
        evalDayPolicy: computedDayPolicy(
            documentedDayRisk(plan, SizingStage.Eval, rulebook, enginePolicy),
            strategy.tradesPerDayMax,
            { kind: DayStopRuleKind.None },
            policySizingOf(TradingPhase.Eval),
        ),
        fundedDayPolicy: isFundedDaySizedByRule(plan, enginePolicy)
            ? computedDayPolicy(
                  documentedDayRisk(
                      plan,
                      SizingStage.Funded,
                      rulebook,
                      enginePolicy,
                  ),
                  funded.tradesPerDayMax,
                  fundedStopRule,
                  policySizingOf(TradingPhase.Funded),
              )
            : flatDayPolicy(
                  documentedFundedRisk(rulebook, enginePolicy),
                  documentedFundedTrades(rulebook, enginePolicy),
                  fundedStopRule,
                  policySizingOf(TradingPhase.Funded),
              ),
    };
}

export function documentedSizedFundedRisk(
    rulebook: RulebookParameters,
    enginePolicy: EnginePolicy,
): number {
    const fundedRisk = documentedFundedRisk(rulebook, enginePolicy);
    const { instrument, stopPoints } = enginePolicy;
    const issue = simInputsSizingIssue({
        instrument,
        riskPerTrade: fundedRisk,
        stopPoints,
    });
    if (issue !== null) throw new Error(`${SIM_INPUTS_REFUSAL_PREFIX}${issue}`);
    return fundedRisk;
}

export function pricedCumulativeTriggerAssumptionOf(
    inputs: CumulativePayoutTriggerInputs & {
        readonly verifiedCumulativePayoutTrigger?: number | undefined;
    },
): CumulativePayoutTriggerAssumption | undefined {
    const { plan, verifiedCumulativePayoutTrigger } = inputs;
    if (verifiedCumulativePayoutTrigger === undefined) return undefined;
    const trigger = verifiedCumulativeTriggerOf(
        findFirm(plan.id.firm)?.accountPolicy,
        plan,
    );
    return trigger?.amount === verifiedCumulativePayoutTrigger
        ? cumulativePayoutTriggerAssumption(trigger, inputs)
        : undefined;
}

export function toSimInputs(plan: Plan, spec: DocumentedPolicySpec): SimInputs {
    const { enginePolicy, planSerial, rulebook, run } =
        documentedPolicySpecSchema.parse(spec);
    const serial = serializePlanId(plan.id);
    if (planSerial !== undefined && planSerial !== serial) {
        throw new Error(
            `the documented policy spec is for plan ${planSerial}, but it was applied to ${serial}`,
        );
    }
    const { funded, payout, strategy } = rulebook;
    const fundedRisk = documentedSizedFundedRisk(rulebook, enginePolicy);
    const { instrument, stopPoints } = enginePolicy;
    const simulatedPlan = resolveDocumentedPlan(plan, enginePolicy);
    const liveTransferHazard = documentedLiveTransferHazard(
        rulebook,
        simulatedPlan.id.firm,
    );
    const verifiedCumulativePayoutTrigger = verifiedCumulativeTriggerOf(
        findFirm(simulatedPlan.id.firm)?.accountPolicy,
        simulatedPlan,
    )?.amount;
    const { evalDayPolicy, fundedDayPolicy } = buildDocumentedDayPolicies(
        simulatedPlan,
        rulebook,
        enginePolicy,
    );
    return {
        commissionPerRoundTrip: enginePolicy.commissionPerRoundTrip,
        evalDayPolicy,
        fundedDayPolicy,
        fundedHorizonDays: enginePolicy.fundedHorizonDays,
        fundedRrRatio: funded.takeProfitCents / funded.riskCents,
        instrument,
        intradayPathStepsPerR: enginePolicy.intradayPathStepsPerR,
        ...(liveTransferHazard !== undefined && { liveTransferHazard }),
        maxAttempts: run.maxAttempts,
        maxEvalDays: run.maxEvalDays,
        minRetainedCushion: resolveDocumentedRetainedCushion(
            enginePolicy,
            payout,
        ),
        payoutRequestPolicy: PayoutRequestPolicy.FullRequestOnly,
        payoutRequestSize: resolveDocumentedPayoutRequestSize(
            simulatedPlan,
            enginePolicy,
            payout,
        ),
        plan: simulatedPlan,
        rebuyLagDays: enginePolicy.rebuyLagDays,
        riskPerTrade: fundedRisk,
        rrRatio: strategy.rr,
        rungSizing: RungSizing.CapToCushion,
        seed: run.seed,
        stopPoints,
        tradesPerDay: funded.tradesPerDayMax,
        trials: run.trials,
        ...(verifiedCumulativePayoutTrigger !== undefined && {
            verifiedCumulativePayoutTrigger,
        }),
        winrate: strategy.winrate,
    };
}

function isFundedDaySizedByRule(
    plan: Plan,
    enginePolicy: EnginePolicy,
): boolean {
    return hasDayLimits(enginePolicy) || plan.fundedConsistencyRule() !== null;
}
