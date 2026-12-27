import { z } from 'zod';

import type {
    EvalMilestoneGap,
    MilestoneKind,
    RetireComparisonResult,
    ValueAssumption,
    ValueChainStepKind,
    ValueResult,
} from '~/lib/prop-calculator/advisor/value';
import type { PortfolioTimelineResult } from '~/lib/prop-calculator/portfolioTimeline';
import type { Estimate, UncertainValue } from '~/lib/prop-calculator/stats';

import {
    type AccountPersonalPolicy,
    NO_PERSONAL_POLICY,
} from '~/lib/prop-accounts/alerts';
import { planOptInsSchema } from '~/lib/prop-accounts/core';
import {
    findFirm,
    type FirmAccountPolicy,
    FirmId,
    type Plan,
    type PlanOptIns,
    serializePlanId,
    withPlanOptIns,
} from '~/lib/prop-calculator';
import {
    type AccountPendingPayoutCounts,
    accountPendingPayoutCountsSchema,
    type AccountSnapshotInput,
    accountSnapshotInputSchema,
    type Assumption,
    buildEnginePolicy,
    type CumulativePayoutTriggerAssumption,
    DEFAULT_FUNDED_HORIZON_DAYS,
    DEFAULT_MAX_EVAL_DAYS,
    type DocumentedPolicyRun,
    type DocumentedPolicySpec,
    documentedPolicySpecSchema,
    type DocumentedPolicyTimelineGap,
    enginePolicyKey,
    type EnginePolicyPositionSizing,
    hasPersonalCaps,
    type LiveTransferHazardAssumption,
    type MeasuredRebuyLag,
    type NextPayoutProjection,
    resolveDocumentedPayoutRequestSize,
    type RulebookParameters,
    SizingStage,
    type StartBasis,
} from '~/lib/prop-calculator/advisor';
import { stableJson } from '~/lib/stableJson';

export enum OverviewOutcomeKind {
    Failed = 'failed',
    Succeeded = 'succeeded',
}

export enum OverviewRequestGroup {
    Accounts = 'accounts',
    Policy = 'policy',
    Projection = 'projection',
    Values = 'values',
}

export enum OverviewRequestKind {
    AccountFromState = 'account-from-state',
    DocumentedRun = 'documented-run',
    PayoutSizeOptimum = 'payout-size-optimum',
    PlanValues = 'plan-values',
    PortfolioProjection = 'portfolio-projection',
    RetireComparison = 'retire-comparison',
    ValueChain = 'value-chain',
}

export enum ValueChainStepOutcomeKind {
    Unavailable = 'unavailable',
    Value = 'value',
}

export interface AccountFromStateFigures {
    readonly milestone: AccountMilestoneFigures;
    readonly nextPayout: NextPayoutProjection | null;
    readonly stage: SizingStage.Eval | SizingStage.Funded;
    readonly startBasis: StartBasis.FromState;
    readonly trials: number;
    readonly valueAtPrevious?: ValueChainStepOutcome;
    readonly valueNow: ValueResult;
}

export interface AccountMilestoneFigures {
    readonly breachesFloor?: boolean;
    readonly debited: null | number;
    readonly kind: MilestoneKind.Eval | MilestoneKind.Funded;
    readonly received: null | number;
    readonly unmetGates: readonly EvalMilestoneGap[];
    readonly value: ValueChainStepOutcome;
}

export interface DocumentedRunFigures {
    readonly anyPayoutGivenFundedProbability: UncertainValue;
    readonly attemptPassProbability: Estimate;
    readonly costPerAttempt: Estimate;
    readonly costPerFundedAccount: number;
    readonly cumulativePayoutTrigger?: CumulativePayoutTriggerAssumption;
    readonly daysToPass: Estimate | null;
    readonly expectedMonthlyNet: Estimate;
    readonly expectedMonthlyRealizedNet: Estimate;
    readonly expectedNetPerAttempt: Estimate;
    readonly expectedPayoutPerFundedAccount: UncertainValue;
    readonly fundedBustProbability: Estimate;
    readonly fundedHorizonDays: number;
    readonly fundedPayoutCountDistribution: readonly number[];
    readonly fundedSurvivalProbability: Estimate;
    readonly liveTransfer?: LiveTransferHazardAssumption;
    readonly minRetainedCushion: number;
    readonly payoutRequestSize: number;
    readonly payoutsPerFundedAccount: UncertainValue;
    readonly trials: number;
}

export interface DocumentedSpecBuild {
    readonly assumptions: readonly Assumption[];
    readonly spec: DocumentedPolicySpec;
}

export interface OverviewAccountPlanInput extends OverviewPlanInput {
    readonly account: AccountSnapshotInput;
    readonly pendingPayoutCounts: AccountPendingPayoutCounts;
    readonly previous?: OverviewPreviousAccount;
}

export type OverviewOutcome =
    | {
          readonly key: string;
          readonly kind: OverviewOutcomeKind.Failed;
          readonly reason: string;
      }
    | {
          readonly key: string;
          readonly kind: OverviewOutcomeKind.Succeeded;
          readonly result: OverviewResult;
      };

export interface OverviewPlanInput {
    readonly firmId: FirmId;
    readonly measuredRebuyLag: MeasuredRebuyLag | null;
    readonly optIns: PlanOptIns;
    readonly planSerial: string;
}

export interface OverviewPlanKeyInput {
    readonly firmId: FirmId;
    readonly optIns: PlanOptIns;
    readonly planSerial: string;
}

export interface OverviewPreviousAccount {
    readonly account: AccountSnapshotInput;
    readonly pendingPayoutCounts: AccountPendingPayoutCounts;
}

export interface OverviewProjectionPlanInput extends OverviewPlanInput {
    readonly accounts: number;
}

export interface OverviewRequest {
    readonly account?: AccountSnapshotInput | undefined;
    readonly accounts?: number | undefined;
    readonly firmId: FirmId;
    readonly kind: OverviewRequestKind;
    readonly optIns: PlanOptIns;
    readonly pendingPayoutCounts?: AccountPendingPayoutCounts | undefined;
    readonly planSerial: string;
    readonly previous?: OverviewPreviousAccount | undefined;
    readonly spec: DocumentedPolicySpec;
}

export type OverviewResult =
    | {
          readonly figures: AccountFromStateFigures;
          readonly kind: OverviewRequestKind.AccountFromState;
      }
    | {
          readonly figures: DocumentedRunFigures;
          readonly kind: OverviewRequestKind.DocumentedRun;
      }
    | {
          readonly figures: PayoutSizeOptimumFigures;
          readonly kind: OverviewRequestKind.PayoutSizeOptimum;
      }
    | {
          readonly figures: PlanValuesFigures;
          readonly kind: OverviewRequestKind.PlanValues;
      }
    | {
          readonly figures: PortfolioProjectionFigures;
          readonly kind: OverviewRequestKind.PortfolioProjection;
      }
    | {
          readonly figures: RetireComparisonResult;
          readonly kind: OverviewRequestKind.RetireComparison;
      }
    | {
          readonly figures: ValueChainFigures;
          readonly kind: OverviewRequestKind.ValueChain;
      };

export interface OverviewWorkerRequest {
    readonly requests: readonly OverviewRequest[];
}

export interface OverviewWorkerResult {
    readonly outcomes: readonly OverviewOutcome[];
}

export interface PayoutSizeOptimumFigures {
    readonly creditSensitive: boolean;
    readonly cumulativePayoutTrigger?: CumulativePayoutTriggerAssumption;
    readonly evaluatedSizes: number;
    readonly expectedMonthlyNet: Estimate;
    readonly expectedMonthlyRealizedNet: Estimate;
    readonly fundedBustProbability: Estimate;
    readonly liveTransfer?: LiveTransferHazardAssumption;
    readonly requestSize: number;
}

export interface PlanValuesFigures {
    readonly freshFundedValue: ValueResult;
    readonly retryFee: number;
    readonly trials: number;
    readonly valueFreshEval: ValueResult;
}

export interface PortfolioProjectionFigures {
    readonly accountsRequested: number;
    readonly accountsSimulated: number;
    readonly dayBudget: number;
    readonly minRetainedCushion: number;
    readonly payoutRequestSize: number;
    readonly timeline: PortfolioTimelineResult;
    readonly timelineGaps: readonly DocumentedPolicyTimelineGap[];
    readonly trials: number;
}

export interface ValueChainFigures {
    readonly steps: readonly ValueChainStepFigures[];
    readonly trials: number;
}

export interface ValueChainStepFigures {
    readonly assumptions: readonly ValueAssumption[];
    readonly kind: ValueChainStepKind;
    readonly outcome: ValueChainStepOutcome;
}

export type ValueChainStepOutcome =
    | {
          readonly kind: ValueChainStepOutcomeKind.Unavailable;
          readonly reason: string;
      }
    | {
          readonly kind: ValueChainStepOutcomeKind.Value;
          readonly value: ValueResult;
      };

interface DocumentedSpecInput {
    readonly accountPolicy?: FirmAccountPolicy | undefined;
    readonly fundedHorizonDays: number;
    readonly measuredRebuyLag?: MeasuredRebuyLag | null | undefined;
    readonly overrides: AccountPersonalPolicy;
    readonly plan: Plan;
    readonly positionSizing?: EnginePolicyPositionSizing | null;
    readonly rulebook: RulebookParameters;
    readonly run: DocumentedPolicyRun;
}

const OVERVIEW_FUNDED_HORIZON_DAYS = DEFAULT_FUNDED_HORIZON_DAYS;

const REQUEST_GROUP: Readonly<
    Record<OverviewRequestKind, OverviewRequestGroup>
> = {
    [OverviewRequestKind.AccountFromState]: OverviewRequestGroup.Accounts,
    [OverviewRequestKind.DocumentedRun]: OverviewRequestGroup.Policy,
    [OverviewRequestKind.PayoutSizeOptimum]: OverviewRequestGroup.Policy,
    [OverviewRequestKind.PlanValues]: OverviewRequestGroup.Values,
    [OverviewRequestKind.PortfolioProjection]: OverviewRequestGroup.Projection,
    [OverviewRequestKind.RetireComparison]: OverviewRequestGroup.Accounts,
    [OverviewRequestKind.ValueChain]: OverviewRequestGroup.Values,
};

const ACCOUNT_REQUEST_KINDS: ReadonlySet<OverviewRequestKind> = new Set(
    Object.values(OverviewRequestKind).filter(
        (kind) => REQUEST_GROUP[kind] === OverviewRequestGroup.Accounts,
    ),
);

const DOCUMENTED_ENGINE_KINDS: readonly OverviewRequestKind[] = [
    OverviewRequestKind.DocumentedRun,
    OverviewRequestKind.PayoutSizeOptimum,
];

export const ACCOUNT_VALUE_RUN: DocumentedPolicyRun = {
    maxEvalDays: DEFAULT_MAX_EVAL_DAYS,
    seed: 42,
    trials: 2000,
};

const OVERVIEW_PROJECTION_RUN: DocumentedPolicyRun = {
    maxEvalDays: DEFAULT_MAX_EVAL_DAYS,
    seed: 42,
    trials: 500,
};

const overviewPreviousAccountSchema = z.strictObject({
    account: accountSnapshotInputSchema,
    pendingPayoutCounts: accountPendingPayoutCountsSchema,
}) satisfies z.ZodType<OverviewPreviousAccount>;

export const overviewRequestSchema = z
    .strictObject({
        account: accountSnapshotInputSchema.optional(),
        accounts: z.number().int().positive().optional(),
        firmId: z.enum(FirmId),
        kind: z.enum(OverviewRequestKind),
        optIns: planOptInsSchema,
        pendingPayoutCounts: accountPendingPayoutCountsSchema.optional(),
        planSerial: z.string().min(1),
        previous: overviewPreviousAccountSchema.optional(),
        spec: documentedPolicySpecSchema.refine(
            (spec) => spec.start === undefined,
            {
                error: 'the overview runs a fresh start; a from-state start is not supported here',
                path: ['start'],
            },
        ),
    })
    .superRefine((request, context) => {
        const isProjection =
            request.kind === OverviewRequestKind.PortfolioProjection;
        if (isProjection !== (request.accounts !== undefined)) {
            context.addIssue({
                code: 'custom',
                message: isProjection
                    ? 'a portfolio projection needs the number of accounts it simulates'
                    : 'only a portfolio projection carries an account count',
                path: ['accounts'],
            });
        }
        const isAccountRequest = ACCOUNT_REQUEST_KINDS.has(request.kind);
        if (isAccountRequest !== (request.pendingPayoutCounts !== undefined)) {
            context.addIssue({
                code: 'custom',
                message: isAccountRequest
                    ? 'an account request needs the pending payout counts it was built with'
                    : 'only an account request carries pending payout counts',
                path: ['pendingPayoutCounts'],
            });
        }
        if (
            request.previous !== undefined &&
            request.kind !== OverviewRequestKind.AccountFromState
        ) {
            context.addIssue({
                code: 'custom',
                message:
                    'only an account-from-state request carries a previous account state',
                path: ['previous'],
            });
        }
        if (isAccountRequest === (request.account !== undefined)) return;
        context.addIssue({
            code: 'custom',
            message: isAccountRequest
                ? 'an account request needs the account state it starts from'
                : 'only an account request carries an account state',
            path: ['account'],
        });
    }) satisfies z.ZodType<OverviewRequest>;

export const overviewWorkerRequestSchema = z.strictObject({
    requests: z.array(overviewRequestSchema),
}) satisfies z.ZodType<OverviewWorkerRequest>;

export function buildDocumentedSpec(
    input: DocumentedSpecInput,
): DocumentedSpecBuild {
    const { overrides, plan, rulebook, run } = input;
    const { assumptions, policy } = buildEnginePolicy({
        accountPolicy: input.accountPolicy,
        fundedHorizonDays: input.fundedHorizonDays,
        measuredRebuyLag: input.measuredRebuyLag,
        plan,
        positionSizing: input.positionSizing ?? null,
        rulebook,
    });
    return {
        assumptions,
        spec: withPersonalPolicy(
            {
                enginePolicy: policy,
                planSerial: serializePlanId(plan.id),
                rulebook,
                run,
            },
            overrides,
        ),
    };
}

export function mergeOverviewProgress(
    held: null | OverviewWorkerResult,
    delta: OverviewWorkerResult,
): OverviewWorkerResult {
    return { outcomes: [...(held?.outcomes ?? []), ...delta.outcomes] };
}

export function overviewAccountRequestsFor(
    accounts: readonly OverviewAccountPlanInput[],
    rulebook: RulebookParameters,
): readonly OverviewRequest[] {
    return accountRequestsOf(
        OverviewRequestKind.AccountFromState,
        accounts,
        rulebook,
    );
}

export function overviewDocumentedRequestOf(
    request: OverviewRequest,
): null | number {
    const plan = resolvedPlanOf(request);
    return plan === null
        ? null
        : resolveDocumentedPayoutRequestSize(
              plan,
              request.spec.enginePolicy,
              request.spec.rulebook.payout,
          );
}

export function overviewPlanKey(plan: OverviewPlanKeyInput): string {
    return stableJson({
        firmId: plan.firmId,
        optIns: plan.optIns,
        planSerial: plan.planSerial,
    });
}

export function overviewPlanOptInsOf(
    plan: Pick<Plan, 'takesFundedReset' | 'takesOneTimeEarlyWithdrawal'>,
): PlanOptIns {
    return {
        takesFundedReset: plan.takesFundedReset,
        takesOneTimeEarlyWithdrawal: plan.takesOneTimeEarlyWithdrawal,
    };
}

export function overviewPlanValueRequestsFor(
    plans: readonly OverviewPlanInput[],
    rulebook: RulebookParameters,
): readonly OverviewRequest[] {
    return planRequestsOf(OverviewRequestKind.PlanValues, plans, rulebook);
}

export function overviewProjectionRequestsFor(
    plans: readonly OverviewProjectionPlanInput[],
    rulebook: RulebookParameters,
): readonly OverviewRequest[] {
    const requests = new Map<string, OverviewRequest>();
    for (const input of plans) {
        if (input.accounts < 1) continue;
        const plan = resolvedPlanOf(input);
        if (plan === null) continue;
        const request: OverviewRequest = {
            accounts: input.accounts,
            firmId: input.firmId,
            kind: OverviewRequestKind.PortfolioProjection,
            optIns: input.optIns,
            planSerial: input.planSerial,
            spec: documentedSpecFor(
                plan,
                input,
                rulebook,
                OVERVIEW_PROJECTION_RUN,
            ),
        };
        requests.set(overviewRequestKey(request), request);
    }
    return requests.values().toArray();
}

export function overviewRequestGroupOf(
    request: Pick<OverviewRequest, 'kind'>,
): OverviewRequestGroup {
    return REQUEST_GROUP[request.kind];
}

export function overviewRequestKey(request: OverviewRequest): string {
    const { spec } = request;
    return stableJson({
        account: request.account ?? null,
        accounts: request.accounts ?? null,
        firmId: request.firmId,
        kind: request.kind,
        optIns: request.optIns,
        pendingPayoutCounts: request.pendingPayoutCounts ?? null,
        planSerial: request.planSerial,
        policy: enginePolicyKey(spec.enginePolicy),
        previous: request.previous ?? null,
        rulebook: engineRulebookOf(spec.rulebook),
        run: spec.run,
        start: spec.start ?? null,
    });
}

export function overviewRequestsByGroup(
    requests: readonly OverviewRequest[],
): Readonly<Record<OverviewRequestGroup, readonly OverviewRequest[]>> {
    return {
        [OverviewRequestGroup.Accounts]: requestsOfGroup(
            requests,
            OverviewRequestGroup.Accounts,
        ),
        [OverviewRequestGroup.Policy]: requestsOfGroup(
            requests,
            OverviewRequestGroup.Policy,
        ),
        [OverviewRequestGroup.Projection]: requestsOfGroup(
            requests,
            OverviewRequestGroup.Projection,
        ),
        [OverviewRequestGroup.Values]: requestsOfGroup(
            requests,
            OverviewRequestGroup.Values,
        ),
    };
}

export function overviewRequestsFor(
    plans: readonly OverviewPlanInput[],
    rulebook: RulebookParameters,
): readonly OverviewRequest[] {
    const requests = new Map<string, OverviewRequest>();
    for (const input of plans) {
        const plan = resolvedPlanOf(input);
        if (plan === null) continue;
        const spec = documentedSpecFor(plan, input, rulebook);
        for (const kind of DOCUMENTED_ENGINE_KINDS) {
            const request: OverviewRequest = {
                firmId: input.firmId,
                kind,
                optIns: input.optIns,
                planSerial: input.planSerial,
                spec,
            };
            requests.set(overviewRequestKey(request), request);
        }
    }
    return requests.values().toArray();
}

export function overviewRequestsKey(
    requests: readonly OverviewRequest[],
): string {
    return requests.map((request) => overviewRequestKey(request)).join('\n');
}

export function overviewRetireRequestsFor(
    accounts: readonly OverviewAccountPlanInput[],
    rulebook: RulebookParameters,
): readonly OverviewRequest[] {
    return accountRequestsOf(
        OverviewRequestKind.RetireComparison,
        accounts,
        rulebook,
    );
}

export function overviewValueChainRequestsFor(
    plans: readonly OverviewPlanInput[],
    rulebook: RulebookParameters,
): readonly OverviewRequest[] {
    return planRequestsOf(OverviewRequestKind.ValueChain, plans, rulebook);
}

export function resolvedPlanOf(input: OverviewPlanKeyInput): null | Plan {
    const plan = findFirm(input.firmId)?.findPlanBySerial(input.planSerial);
    return plan === null || plan === undefined
        ? null
        : withPlanOptIns(plan, input.optIns);
}

export function withPersonalPolicy(
    spec: DocumentedPolicySpec,
    overrides: AccountPersonalPolicy,
): DocumentedPolicySpec {
    const {
        payoutRequestOverride,
        personalCaps,
        personalDll,
        retainedCushionRequest,
    } = overrides;
    const hasCaps = hasPersonalCaps(personalCaps);
    if (
        payoutRequestOverride === null &&
        retainedCushionRequest === null &&
        !hasCaps &&
        personalDll === null
    ) {
        return spec;
    }
    const { enginePolicy } = spec;
    return {
        ...spec,
        enginePolicy: {
            ...enginePolicy,
            ...(hasCaps && { personalCaps }),
            ...(personalDll !== null && { personalDll }),
            payoutRequestOverride:
                payoutRequestOverride ?? enginePolicy.payoutRequestOverride,
            retainedCushionRequest:
                retainedCushionRequest === null
                    ? enginePolicy.retainedCushionRequest
                    : Math.max(
                          enginePolicy.retainedCushionRequest ?? 0,
                          retainedCushionRequest,
                      ),
        },
    };
}

export function withPreviousAccount(
    request: OverviewRequest | undefined,
    previous: null | OverviewPreviousAccount,
): OverviewRequest | undefined {
    return request === undefined || previous === null
        ? request
        : { ...request, previous };
}

function accountRequestsOf(
    kind:
        | OverviewRequestKind.AccountFromState
        | OverviewRequestKind.RetireComparison,
    accounts: readonly OverviewAccountPlanInput[],
    rulebook: RulebookParameters,
): readonly OverviewRequest[] {
    const requests = new Map<string, OverviewRequest>();
    for (const input of accounts) {
        if (input.account.stage === SizingStage.Live) continue;
        const plan = resolvedPlanOf(input);
        if (plan === null) continue;
        const request: OverviewRequest = {
            account: input.account,
            firmId: input.firmId,
            kind,
            optIns: input.optIns,
            pendingPayoutCounts: input.pendingPayoutCounts,
            planSerial: input.planSerial,
            ...(kind === OverviewRequestKind.AccountFromState &&
                input.previous !== undefined && { previous: input.previous }),
            spec: documentedSpecFor(plan, input, rulebook),
        };
        requests.set(overviewRequestKey(request), request);
    }
    return requests.values().toArray();
}

function documentedSpecFor(
    plan: Plan,
    input: OverviewPlanInput,
    rulebook: RulebookParameters,
    run: DocumentedPolicyRun = ACCOUNT_VALUE_RUN,
): DocumentedPolicySpec {
    return buildDocumentedSpec({
        accountPolicy: findFirm(input.firmId)?.accountPolicy,
        fundedHorizonDays: OVERVIEW_FUNDED_HORIZON_DAYS,
        measuredRebuyLag: input.measuredRebuyLag,
        overrides: NO_PERSONAL_POLICY,
        plan,
        rulebook,
        run,
    }).spec;
}

function engineRulebookOf(
    rulebook: RulebookParameters,
): Omit<RulebookParameters, 'display'> & { readonly display: null } {
    return { ...rulebook, display: null };
}

function planRequestsOf(
    kind: OverviewRequestKind.PlanValues | OverviewRequestKind.ValueChain,
    plans: readonly OverviewPlanInput[],
    rulebook: RulebookParameters,
): readonly OverviewRequest[] {
    const requests = new Map<string, OverviewRequest>();
    for (const input of plans) {
        const plan = resolvedPlanOf(input);
        if (plan === null) continue;
        const request: OverviewRequest = {
            firmId: input.firmId,
            kind,
            optIns: input.optIns,
            planSerial: input.planSerial,
            spec: documentedSpecFor(plan, input, rulebook),
        };
        requests.set(overviewRequestKey(request), request);
    }
    return requests.values().toArray();
}

function requestsOfGroup(
    requests: readonly OverviewRequest[],
    group: OverviewRequestGroup,
): readonly OverviewRequest[] {
    return requests.filter(
        (request) => overviewRequestGroupOf(request) === group,
    );
}
