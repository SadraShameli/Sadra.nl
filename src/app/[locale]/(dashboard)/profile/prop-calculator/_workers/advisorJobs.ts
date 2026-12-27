import type { SimStart } from '~/lib/prop-calculator/simulator';

import { describeSimulationFailure } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/simulationFailure';
import {
    type Plan,
    restoreFundedCycleTracker,
    TradingPhase,
} from '~/lib/prop-calculator';
import {
    type EngineOptimumRequest,
    NO_PENDING_PAYOUT_COUNTS,
    type ReconstructedFundedOrEvalAccount,
    runEngineOptimum,
} from '~/lib/prop-calculator/advisor';
import {
    payoutStakeComparison,
    riskCandidateValues,
    tradeValueSwing,
    valueAtState,
} from '~/lib/prop-calculator/advisor/value';

import {
    type AdvisorRequestOutcome,
    AdvisorRequestOutcomeKind,
    type AdvisorValueRequest,
    type AdvisorValueResult,
    type AdvisorValueSlot,
} from './advisorWorkerMessages';

export function advisorRequestOutcomeOf(
    plan: Plan,
    request: EngineOptimumRequest,
): AdvisorRequestOutcome {
    try {
        return {
            kind: AdvisorRequestOutcomeKind.Succeeded,
            result: runEngineOptimum(plan, request),
        };
    } catch (error) {
        return {
            kind: AdvisorRequestOutcomeKind.Failed,
            reason: describeSimulationFailure(error),
            source: request.source,
        };
    }
}

export function advisorValueOutcomeOf(
    plan: Plan,
    request: AdvisorValueRequest,
): AdvisorValueResult {
    const { rr, spec } = request;
    const rebuilt = attempt(() => reconstructedAccountOf(plan, request.start));
    const slot = <T>(
        compute: (account: ReconstructedFundedOrEvalAccount) => T,
    ): AdvisorValueSlot<T> =>
        rebuilt.kind === AdvisorRequestOutcomeKind.Failed
            ? rebuilt
            : attempt(() => compute(rebuilt.value));
    return {
        candidates: slot((account) =>
            riskCandidateValues(account, spec, {
                riskGrid: request.candidateRiskGrid,
                rr,
            }),
        ),
        now: slot((account) => valueAtState(account, spec)),
        payoutStake:
            request.payoutStake === null
                ? null
                : slot((account) =>
                      payoutStakeComparison(account, spec, {
                          reducedRiskDollars:
                              request.payoutStake?.reducedRiskDollars,
                      }),
                  ),
        swings: request.rungs.map((rung, position) => ({
            outcome: slot((account) =>
                tradeValueSwing(account, spec, {
                    ...rung,
                    earlierRisks: request.rungs
                        .slice(0, position)
                        .map((earlier) => earlier.risk),
                }),
            ),
            rung,
        })),
    };
}

export function reconstructedAccountOf(
    plan: Plan,
    start: SimStart,
): ReconstructedFundedOrEvalAccount {
    const { state } = start;
    const shared = {
        ...NO_PENDING_PAYOUT_COUNTS,
        assumptions: [],
        contractLimit: null,
        cushion: state.balance - state.threshold,
        plan,
        resolvedDailyLossLimit: null,
        state,
    };
    switch (start.phase) {
        case TradingPhase.Eval: {
            return { ...shared, fundedTracker: null, kind: TradingPhase.Eval };
        }
        case TradingPhase.Funded: {
            return {
                ...shared,
                fundedTracker: restoreFundedCycleTracker(state, start.seed),
                kind: TradingPhase.Funded,
            };
        }
    }
}

function attempt<T>(compute: () => T): AdvisorValueSlot<T> {
    try {
        return { kind: AdvisorRequestOutcomeKind.Succeeded, value: compute() };
    } catch (error) {
        return {
            kind: AdvisorRequestOutcomeKind.Failed,
            reason: describeSimulationFailure(error),
        };
    }
}
