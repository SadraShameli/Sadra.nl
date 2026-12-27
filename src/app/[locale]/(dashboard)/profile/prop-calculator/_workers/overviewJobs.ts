import { describeSimulationFailure } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/simulationFailure';
import { errorText } from '~/lib/i18n/ErrorText';
import { type Plan, TradingPhase } from '~/lib/prop-calculator';
import {
    AccountReconstruction,
    AdviceSource,
    applicableTimelineGaps,
    type DocumentedPolicySpec,
    documentedPolicyTimelineInputs,
    liveTransferAssumptionOf,
    type NextPayoutProjection,
    PayoutSizeSweepResultKind,
    pricedCumulativeTriggerAssumptionOf,
    type ReconstructedFundedOrEvalAccount,
    ReconstructedLiveKind,
    runEngineOptimum,
    runPayoutSizeSweep,
    SizingStage,
    StartBasis,
    toSimInputs,
} from '~/lib/prop-calculator/advisor';
import {
    type EvalMilestone,
    evalStartAccount,
    freshFundedAccount,
    MilestoneKind,
    milestoneState,
    requestNowValue,
    requireValue,
    retireComparison,
    startStateOf,
    VALUE_CHAIN_STEP_ORDER,
    valueAfterPass,
    valueAtState,
    valueChain,
    type ValueChainResult,
    type ValueChainStepKind,
    type ValueResult,
    ValueResultKind,
} from '~/lib/prop-calculator/advisor/value';
import {
    DEFAULT_DAY_BUDGET,
    type PortfolioTimelineInputs,
    simulatePortfolioTimeline,
} from '~/lib/prop-calculator/portfolioTimeline';
import { type SimInputs, simulate } from '~/lib/prop-calculator/simulator';
import { type Estimate, meanStandardError } from '~/lib/prop-calculator/stats';

import {
    type AccountMilestoneFigures,
    type OverviewOutcome,
    OverviewOutcomeKind,
    type OverviewPreviousAccount,
    type OverviewRequest,
    overviewRequestKey,
    OverviewRequestKind,
    type OverviewResult,
    resolvedPlanOf,
    type ValueChainStepFigures,
    type ValueChainStepOutcome,
    ValueChainStepOutcomeKind,
} from './overviewWorkerMessages';

export function overviewOutcomeOf(request: OverviewRequest): OverviewOutcome {
    const key = overviewRequestKey(request);
    try {
        const plan = planOf(request);
        return {
            key,
            kind: OverviewOutcomeKind.Succeeded,
            result: resultOf(plan, request),
        };
    } catch (error) {
        return {
            key,
            kind: OverviewOutcomeKind.Failed,
            reason: describeSimulationFailure(error),
        };
    }
}

function accountFromStateResultOf(
    plan: Plan,
    request: OverviewRequest,
): OverviewResult {
    const account = fromStateAccountOf(plan, request);
    const { spec } = request;
    return {
        figures: {
            milestone: milestoneFiguresOf(account, spec),
            nextPayout:
                account.kind === TradingPhase.Funded
                    ? nextPayoutOf(account, spec)
                    : null,
            stage:
                account.kind === TradingPhase.Eval
                    ? SizingStage.Eval
                    : SizingStage.Funded,
            startBasis: StartBasis.FromState,
            trials: spec.run.trials,
            ...(request.previous !== undefined && {
                valueAtPrevious: previousValueOutcomeOf(
                    plan,
                    request.previous,
                    spec,
                ),
            }),
            valueNow: requireValue(valueAtState(account, spec)),
        },
        kind: OverviewRequestKind.AccountFromState,
    };
}

function daysToPassOf(values: readonly number[]): Estimate | null {
    if (values.length === 0) return null;
    let sum = 0;
    let squaredSum = 0;
    for (const value of values) {
        sum += value;
        squaredSum += value * value;
    }
    return {
        standardError: meanStandardError(sum, squaredSum, values.length),
        value: sum / values.length,
    };
}

function documentedRunResultOf(
    plan: Plan,
    spec: DocumentedPolicySpec,
): OverviewResult {
    const inputs = toSimInputs(plan, spec);
    const out = simulate(inputs);
    const { estimates } = out;
    const liveTransfer = liveTransferAssumptionOf(
        inputs,
        out.liveTransferProbability,
    );
    const cumulativePayoutTrigger = pricedCumulativeTriggerAssumptionOf(inputs);
    return {
        figures: {
            anyPayoutGivenFundedProbability:
                estimates.anyPayoutGivenFundedProbability,
            attemptPassProbability: estimates.attemptPassProbability,
            costPerAttempt: estimates.costPerAttempt,
            costPerFundedAccount: out.costPerFundedAccount,
            ...(cumulativePayoutTrigger !== undefined && {
                cumulativePayoutTrigger,
            }),
            daysToPass: daysToPassOf(out.daysToPassValues),
            expectedMonthlyNet: estimates.expectedMonthlyNet,
            expectedMonthlyRealizedNet: estimates.expectedMonthlyRealizedNet,
            expectedNetPerAttempt: estimates.expectedNetPerAttempt,
            expectedPayoutPerFundedAccount:
                estimates.expectedPayoutPerFundedAccount,
            fundedBustProbability: estimates.fundedBustProbability,
            fundedHorizonDays: inputs.fundedHorizonDays,
            fundedPayoutCountDistribution: out.fundedPayoutCountDistribution,
            fundedSurvivalProbability: estimates.fundedSurvivalProbability,
            ...(liveTransfer !== undefined && { liveTransfer }),
            minRetainedCushion: requiredInput(inputs, 'minRetainedCushion'),
            payoutRequestSize: requiredInput(inputs, 'payoutRequestSize'),
            payoutsPerFundedAccount: estimates.payoutsPerFundedAccount,
            trials: inputs.trials,
        },
        kind: OverviewRequestKind.DocumentedRun,
    };
}

function evalMilestoneValueOf(
    account: ReconstructedFundedOrEvalAccount,
    milestone: EvalMilestone,
    spec: DocumentedPolicySpec,
): ValueResult {
    const { state } = milestone;
    if (account.plan.isPassed(state)) return valueAfterPass(account.plan, spec);
    return requireValue(
        valueAtState(
            {
                ...account,
                cushion: state.balance - state.threshold,
                state,
            },
            spec,
        ),
    );
}

function fromStateAccountOf(
    plan: Plan,
    request: OverviewRequest,
): ReconstructedFundedOrEvalAccount {
    const { account: snapshot } = request;
    if (snapshot === undefined) {
        throw new Error(
            'overviewWorker: an account request has no account state',
        );
    }
    const { pendingPayoutCounts } = request;
    if (pendingPayoutCounts === undefined) {
        throw new Error(
            'overviewWorker: an account request has no pending payout counts',
        );
    }
    const account = AccountReconstruction.rebuild(
        snapshot,
        plan,
        null,
        pendingPayoutCounts,
        request.spec.rulebook.live.cushionPercent,
    );
    if (account.kind === ReconstructedLiveKind.Live) {
        throw new Error(
            'overviewWorker: a live account has no from-state value model',
        );
    }
    return account;
}

function milestoneFiguresOf(
    account: ReconstructedFundedOrEvalAccount,
    spec: DocumentedPolicySpec,
): AccountMilestoneFigures {
    const milestone = milestoneState(account, spec);
    switch (milestone.kind) {
        case MilestoneKind.Eval: {
            return {
                debited: null,
                kind: MilestoneKind.Eval,
                received: null,
                unmetGates: milestone.unmetGates,
                value: valueOutcomeOf(() =>
                    evalMilestoneValueOf(account, milestone, spec),
                ),
            };
        }
        case MilestoneKind.Funded: {
            return {
                breachesFloor: milestone.plan.isBust(
                    milestone.state,
                    TradingPhase.Funded,
                ),
                debited: milestone.debited,
                kind: MilestoneKind.Funded,
                received: milestone.traderReceives,
                unmetGates: [],
                value: valueOutcomeOf(
                    () => requestNowValue(account, milestone, spec).requestNow,
                ),
            };
        }
        case MilestoneKind.Live:
        case ValueResultKind.NotModeled: {
            throw new Error(
                'overviewWorker: the account has no modeled next milestone',
            );
        }
    }
}

function nextPayoutOf(
    account: ReconstructedFundedOrEvalAccount,
    spec: DocumentedPolicySpec,
): NextPayoutProjection {
    const start = startStateOf(account.plan, account);
    if (start.phase !== TradingPhase.Funded) {
        throw new Error(
            'overviewWorker: a next payout projection needs a funded account',
        );
    }
    const result = runEngineOptimum(account.plan, {
        base: toSimInputs(account.plan, spec),
        pendingPayouts: account.pendingPayouts ?? 0,
        policy: spec.enginePolicy,
        source: AdviceSource.NextPayoutProjection,
        start,
    });
    if (result.source !== AdviceSource.NextPayoutProjection) {
        throw new Error(
            'overviewWorker: the engine runner returned another result for a next payout projection',
        );
    }
    return result.projection;
}

function payoutSizeOptimumResultOf(
    plan: Plan,
    spec: DocumentedPolicySpec,
): OverviewResult {
    const sweep = runPayoutSizeSweep(plan, {
        source: AdviceSource.PayoutSizeSweep,
        spec,
    });
    if (sweep.kind === PayoutSizeSweepResultKind.NoOptimum) {
        throw new Error(sweep.issue);
    }
    const { optimum } = sweep;
    const { winner } = optimum;
    if (winner.kind !== StartBasis.Fresh) {
        throw new Error(
            'overviewWorker: the payout-size sweep returned a from-state row for a fresh-start request',
        );
    }
    return {
        figures: {
            creditSensitive: optimum.creditSensitive,
            ...(optimum.cumulativePayoutTrigger !== undefined && {
                cumulativePayoutTrigger: optimum.cumulativePayoutTrigger,
            }),
            evaluatedSizes: optimum.rows.length,
            expectedMonthlyNet: winner.out.estimates.expectedMonthlyNet,
            expectedMonthlyRealizedNet:
                winner.out.estimates.expectedMonthlyRealizedNet,
            fundedBustProbability: winner.out.estimates.fundedBustProbability,
            ...(optimum.liveTransfer !== undefined && {
                liveTransfer: optimum.liveTransfer,
            }),
            requestSize: winner.requestSize,
        },
        kind: OverviewRequestKind.PayoutSizeOptimum,
    };
}

function planOf(request: OverviewRequest): Plan {
    const plan = resolvedPlanOf(request);
    if (plan === null) {
        throw new Error(errorText('propTools.worker.planNotFound'));
    }
    return plan;
}

function planValuesResultOf(
    plan: Plan,
    spec: DocumentedPolicySpec,
): OverviewResult {
    return {
        figures: {
            freshFundedValue: requireValue(
                valueAtState(freshFundedAccount(plan), spec),
            ),
            retryFee: plan.retryFee(),
            trials: spec.run.trials,
            valueFreshEval: requireValue(
                valueAtState(evalStartAccount(plan), spec),
            ),
        },
        kind: OverviewRequestKind.PlanValues,
    };
}

function portfolioProjectionResultOf(
    plan: Plan,
    request: OverviewRequest,
): OverviewResult {
    const { accounts, spec } = request;
    if (accounts === undefined) {
        throw new Error(
            'overviewWorker: a portfolio projection request has no account count',
        );
    }
    const inputs = documentedPolicyTimelineInputs(plan, spec, accounts);
    const timeline = simulatePortfolioTimeline(inputs);
    return {
        figures: {
            accountsRequested: accounts,
            accountsSimulated: timeline.accountsSimulated,
            dayBudget: inputs.dayBudget ?? DEFAULT_DAY_BUDGET,
            minRetainedCushion: requiredTimelineInput(
                inputs,
                'minRetainedCushion',
            ),
            payoutRequestSize: requiredTimelineInput(
                inputs,
                'payoutRequestSize',
            ),
            timeline,
            timelineGaps: applicableTimelineGaps(spec, plan),
            trials: inputs.trials,
        },
        kind: OverviewRequestKind.PortfolioProjection,
    };
}

function previousValueOutcomeOf(
    plan: Plan,
    previous: OverviewPreviousAccount,
    spec: DocumentedPolicySpec,
): ValueChainStepOutcome {
    return valueOutcomeOf(() => {
        const account = AccountReconstruction.rebuild(
            previous.account,
            plan,
            null,
            previous.pendingPayoutCounts,
            spec.rulebook.live.cushionPercent,
        );
        if (account.kind === ReconstructedLiveKind.Live) {
            throw new Error(
                'overviewWorker: a live account has no from-state value model',
            );
        }
        return requireValue(valueAtState(account, spec));
    });
}

function requiredInput(
    inputs: SimInputs,
    field: 'minRetainedCushion' | 'payoutRequestSize',
): number {
    const value = inputs[field];
    if (value === undefined) {
        throw new Error(`overviewWorker: toSimInputs left ${field} unset`);
    }
    return value;
}

function requiredTimelineInput(
    inputs: PortfolioTimelineInputs,
    field: 'minRetainedCushion' | 'payoutRequestSize',
): number {
    const value = inputs[field];
    if (value === undefined) {
        throw new Error(
            `overviewWorker: documentedPolicyTimelineInputs left ${field} unset`,
        );
    }
    return value;
}

function resultOf(plan: Plan, request: OverviewRequest): OverviewResult {
    switch (request.kind) {
        case OverviewRequestKind.AccountFromState: {
            return accountFromStateResultOf(plan, request);
        }
        case OverviewRequestKind.DocumentedRun: {
            return documentedRunResultOf(plan, request.spec);
        }
        case OverviewRequestKind.PayoutSizeOptimum: {
            return payoutSizeOptimumResultOf(plan, request.spec);
        }
        case OverviewRequestKind.PlanValues: {
            return planValuesResultOf(plan, request.spec);
        }
        case OverviewRequestKind.PortfolioProjection: {
            return portfolioProjectionResultOf(plan, request);
        }
        case OverviewRequestKind.RetireComparison: {
            return retireComparisonResultOf(plan, request);
        }
        case OverviewRequestKind.ValueChain: {
            return valueChainResultOf(plan, request.spec);
        }
    }
}

function retireComparisonResultOf(
    plan: Plan,
    request: OverviewRequest,
): OverviewResult {
    const outcome = retireComparison(
        fromStateAccountOf(plan, request),
        request.spec,
        { isCapacityBound: false, replacementPlan: plan },
    );
    if ('kind' in outcome) {
        throw new Error(
            'overviewWorker: the account has no modeled retire comparison',
        );
    }
    return { figures: outcome, kind: OverviewRequestKind.RetireComparison };
}

function valueChainResultOf(
    plan: Plan,
    spec: DocumentedPolicySpec,
): OverviewResult {
    const chain = valueChain(plan, spec);
    return {
        figures: {
            steps: VALUE_CHAIN_STEP_ORDER.map((kind) =>
                valueChainStepOf(kind, chain),
            ),
            trials: spec.run.trials,
        },
        kind: OverviewRequestKind.ValueChain,
    };
}

function valueChainStepOf(
    kind: ValueChainStepKind,
    chain: ValueChainResult,
): ValueChainStepFigures {
    const built = chain.steps.find((step) => step.kind === kind);
    if (built !== undefined) {
        return {
            assumptions: built.assumptions,
            kind,
            outcome: {
                kind: ValueChainStepOutcomeKind.Value,
                value: built.value,
            },
        };
    }
    const failure = chain.failedSteps.find((step) => step.kind === kind);
    if (failure === undefined) {
        throw new Error(
            `overviewWorker: the value chain reported neither a value nor a failure for the ${kind} step`,
        );
    }
    return {
        assumptions: [],
        kind,
        outcome: {
            kind: ValueChainStepOutcomeKind.Unavailable,
            reason: describeSimulationFailure(failure.reason),
        },
    };
}

function valueOutcomeOf(valueOf: () => ValueResult): ValueChainStepOutcome {
    try {
        return {
            kind: ValueChainStepOutcomeKind.Value,
            value: valueOf(),
        };
    } catch (error) {
        return {
            kind: ValueChainStepOutcomeKind.Unavailable,
            reason: describeSimulationFailure(error),
        };
    }
}
