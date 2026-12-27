import type { FirmId, PlanOptIns } from '~/lib/prop-calculator';
import type {
    PayoutStakeComparisonOutcome,
    RiskCandidateValuesOutcome,
    TradeValueSwingOutcome,
    ValueOutcome,
} from '~/lib/prop-calculator/advisor/value';
import type { SimStart } from '~/lib/prop-calculator/simulator';

import {
    AdviceSource,
    type DocumentedPolicySpec,
    type EngineOptimumRequest,
    type EngineOptimumRunnerResult,
    enginePolicyKey,
} from '~/lib/prop-calculator/advisor';
import { stableJson } from '~/lib/stableJson';

export enum AdvisorRequestOutcomeKind {
    Failed = 'failed',
    Succeeded = 'succeeded',
}

export interface AdvisorRequestFailed {
    readonly kind: AdvisorRequestOutcomeKind.Failed;
    readonly reason: string;
    readonly source: EngineOptimumRequest['source'];
}

export type AdvisorRequestOutcome =
    AdvisorRequestFailed | AdvisorRequestSucceeded;

export interface AdvisorValueRequest {
    readonly candidateRiskGrid: readonly number[];
    readonly payoutStake: null | { readonly reducedRiskDollars?: number };
    readonly rr: number;
    readonly rungs: readonly AdvisorValueRung[];
    readonly spec: DocumentedPolicySpec;
    readonly start: SimStart;
}

export interface AdvisorValueResult {
    readonly candidates: AdvisorValueSlot<RiskCandidateValuesOutcome>;
    readonly now: AdvisorValueSlot<ValueOutcome>;
    readonly payoutStake: AdvisorValueSlot<PayoutStakeComparisonOutcome> | null;
    readonly swings: readonly AdvisorValueSwing[];
}

export type AdvisorValueSlot<T> =
    | {
          readonly kind: AdvisorRequestOutcomeKind.Failed;
          readonly reason: string;
      }
    | { readonly kind: AdvisorRequestOutcomeKind.Succeeded; readonly value: T };

export interface AdvisorValueSwing {
    readonly outcome: AdvisorValueSlot<TradeValueSwingOutcome>;
    readonly rung: AdvisorValueRung;
}

export interface AdvisorWorkerRequest {
    readonly firmId: FirmId;
    readonly optIns: PlanOptIns;
    readonly planSerial: string;
    readonly requests: readonly EngineOptimumRequest[];
    readonly values?: AdvisorValueRequest | undefined;
}

export interface AdvisorWorkerResult {
    readonly outcomes: readonly AdvisorRequestOutcome[];
    readonly values?: AdvisorValueResult | undefined;
}

interface AdvisorRequestSucceeded {
    readonly kind: AdvisorRequestOutcomeKind.Succeeded;
    readonly result: EngineOptimumRunnerResult;
}

interface AdvisorValueRung {
    readonly risk: number;
    readonly rr: number;
}

export function advisorWorkerCacheKey(request: AdvisorWorkerRequest): string {
    return stableJson({
        firmId: request.firmId,
        optIns: request.optIns,
        planSerial: request.planSerial,
        requests: request.requests.map(canonicalEngineOptimumRequest),
        ...(request.values !== undefined && {
            values: canonicalValueRequest(request.values),
        }),
    });
}

function canonicalEngineOptimumRequest(request: EngineOptimumRequest): unknown {
    switch (request.source) {
        case AdviceSource.FundedSweepFresh:
        case AdviceSource.FundedSweepFromState:
        case AdviceSource.LadderSearchFresh:
        case AdviceSource.LadderSearchFromState:
        case AdviceSource.NextPayoutProjection: {
            return { ...request, policy: enginePolicyKey(request.policy) };
        }
        case AdviceSource.PayoutSizeSweep: {
            return {
                ...request,
                spec: {
                    ...request.spec,
                    enginePolicy: enginePolicyKey(request.spec.enginePolicy),
                },
            };
        }
    }
}

function canonicalValueRequest(request: AdvisorValueRequest): unknown {
    return {
        ...request,
        spec: {
            ...request.spec,
            enginePolicy: enginePolicyKey(request.spec.enginePolicy),
        },
    };
}
