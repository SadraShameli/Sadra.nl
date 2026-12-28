import type { DatedCharge } from '~/lib/prop-calculator/core/DatedCharge';
import type {
    DayPolicy,
    DayStopRule,
    RungSizing,
} from '~/lib/prop-calculator/core/DayPolicy';
import type { CouponDiscounts } from '~/lib/prop-calculator/core/FeeSchedule';
import type { InstrumentSymbol } from '~/lib/prop-calculator/core/Instruments';
import type {
    Dollars,
    Fraction0to1,
} from '~/lib/prop-calculator/core/lib/units';
import type { PayoutRequestPolicy } from '~/lib/prop-calculator/core/PayoutRequestPolicy';
import type { Plan } from '~/lib/prop-calculator/core/Plan';
import type { PositionSizingConfig } from '~/lib/prop-calculator/core/PositionSizing';
import type {
    ReplayCursor,
    ReplayTally,
    TradeReplay,
} from '~/lib/prop-calculator/replay';
import type { Rng } from '~/lib/prop-calculator/rng';
import type {
    EvalAttemptResult,
    LiveTransferOptions,
    TradeTotals,
} from '~/lib/prop-calculator/simulator';

export { TRADING_DAYS_PER_YEAR as DEFAULT_DAY_BUDGET } from '~/lib/prop-calculator/core/constants';

export enum PurchaseCostKind {
    Activation = 'activation',
    Evaluation = 'evaluation',
    EvaluationAndActivation = 'evaluation-and-activation',
}

export enum PurchaseLimitKind {
    Bankroll = 'bankroll',
    MonthlyBudget = 'monthly-budget',
    RoundBudget = 'round-budget',
}

export enum PurchaseOutlookKind {
    AtRisk = 'at-risk',
    Covered = 'covered',
    Nothing = 'nothing',
}

export enum WaitingLimitKind {
    Activation = 'activation',
    AtLeast = 'at-least',
    Idle = 'idle',
    Kept = 'kept',
}

export interface AccountTimelineInputs {
    commissionPerRoundTrip?: number | undefined;
    dayBudget?: number;
    dayStop?: DayStopRule | undefined;
    discounts?: CouponDiscounts | undefined;
    evalDayPolicy?: DayPolicy | undefined;
    fundedDayPolicy?: DayPolicy | undefined;
    idleDayProbability?: number | undefined;
    initialPurchaseDiscounts?: CouponDiscounts | undefined;
    instrument?: InstrumentSymbol | undefined;
    liveTransfer?: LiveTransferOptions | undefined;
    maxEvalDays: number;
    minRetainedCushion?: number | undefined;
    payoutRequestPolicy?: PayoutRequestPolicy | undefined;
    payoutRequestSize?: number | undefined;
    plan: Plan;
    riskPerTrade: number;
    rng: Rng;
    rrRatio: number;
    rungSizing?: RungSizing | undefined;
    stopPoints?: number | undefined;
    tradesPerDay: number;
    winrate: number;
}

export interface AccountTimelineResult {
    cumulativeNet: Float64Array;
    cumulativePayout: Float64Array;
    cumulativeSpend: Float64Array;
}

export interface BankrollBuyingPolicy {
    accountLimit: number;
    isDefaultLimit: boolean;
    liveTransferHazard: Fraction0to1 | null;
    purchase: PurchaseOutlook;
    waitingLimit: null | WaitingLimit;
}

export interface BankrollPolicy {
    maxConcurrentAccounts: null | number;
    monthlyBudget: Dollars | null;
    payoutLagDays: number;
    reinvestFraction: Fraction0to1;
    roundBudget: Dollars | null;
    startingBankroll: Dollars;
}

export interface BankrollTimelineInputs extends Omit<
    PortfolioTimelineInputs,
    'accounts'
> {
    bankroll: BankrollPolicy;
    copyAccounts?: number | undefined;
    fundedRiskPerTrade?: number | undefined;
    fundedRrRatio?: number | undefined;
    fundedTradesPerDay?: number | undefined;
    replay?: TradeReplay;
    replayTally?: ReplayTally;
}

export interface BankrollTimelineResult {
    assumptions: ProjectionAssumptions;
    buyingPolicy: BankrollBuyingPolicy;
    cardsBoughtP50: number;
    cashP10: number[];
    cashP50: number[];
    cashP90: number[];
    cumulativeSpendP10: number[];
    cumulativeSpendP50: number[];
    cumulativeSpendP90: number[];
    days: number[];
    finalNetP50: number;
    measuredCycleDays: null | number;
    pathRuin: Fraction0to1;
    payoutP10: number[];
    payoutP50: number[];
    payoutP90: number[];
    pFinalNetNegative: Fraction0to1;
    trials: number;
    withdrawnP10: number[];
    withdrawnP50: number[];
    withdrawnP90: number[];
}

export interface CardResult {
    attemptsUsed: number;
    evalCharges: readonly DatedCharge[];
    evalCost: number;
    evalDays: number;
    evalRetryCharges: readonly DatedCharge[];
    fundedResetCharges: readonly DatedCharge[];
    payouts: readonly PayoutEvent[];
    totalDays: number;
}

export interface EvalToFundedCycleOptions {
    cardDayBudget: number;
    commission: Dollars;
    discounts: CouponDiscounts | undefined;
    evalDayPolicy: DayPolicy;
    fundedDayPolicy: DayPolicy;
    fundedRrRatio?: number;
    idleDayProbability?: number | undefined;
    liveTransfer?: LiveTransferOptions | undefined;
    maxEvalDays: number;
    maxFundedDays: number;
    minRetainedCushion: Dollars;
    payoutRequestPolicy?: PayoutRequestPolicy | undefined;
    payoutRequestSize: Dollars | undefined;
    plan: Plan;
    positionSizing: null | PositionSizingConfig;
    replay?: ReplayCursor | undefined;
    rng: Rng;
    rrRatio: number;
    rungSizing: RungSizing;
    winrate: Fraction0to1;
}

export interface FundedCardOptions extends Omit<
    EvalToFundedCycleOptions,
    'cardDayBudget' | 'evalDayPolicy' | 'maxEvalDays'
> {
    dayOffsetBase: number;
    passed: PassedEvaluation;
}

export interface FundedCardResult {
    days: number;
    isAliveAtHorizon: boolean;
    payouts: readonly PayoutEvent[];
    resetCharges: readonly DatedCharge[];
}

export type PassedEvaluation = Pick<EvalAttemptResult, 'state' | 'streak'> & {
    totals: TradeTotals;
};

export interface PayoutEvent {
    amount: number;
    dayOffset: number;
}

export interface PhaseAssumptions {
    readonly rewardRisk: number;
    readonly risks: null | readonly number[];
    readonly tradesPerDay: number;
}

export interface PortfolioTimelineInputs {
    accounts: number;
    commissionPerRoundTrip?: number | undefined;
    dayBudget?: number;
    dayStop?: DayStopRule | undefined;
    discounts?: CouponDiscounts | undefined;
    evalDayPolicy?: DayPolicy | undefined;
    fundedDayPolicy?: DayPolicy | undefined;
    idleDayProbability?: number | undefined;
    instrument?: InstrumentSymbol | undefined;
    liveTransferHazard?: Fraction0to1 | undefined;
    maxEvalDays: number;
    minRetainedCushion?: number | undefined;
    payoutRequestPolicy?: PayoutRequestPolicy | undefined;
    payoutRequestSize?: number | undefined;
    plan: Plan;
    riskPerTrade: number;
    rrRatio: number;
    rungSizing?: RungSizing | undefined;
    seed: number;
    stopPoints?: number | undefined;
    tradesPerDay: number;
    trials: number;
    winrate: number;
}

export interface PortfolioTimelineResult {
    accountsSimulated: number;
    assumptions: ProjectionAssumptions;
    breakEvenMonthValues: number[];
    days: number[];
    netP10: number[];
    netP50: number[];
    netP90: number[];
    payoutP10: number[];
    payoutP50: number[];
    payoutP90: number[];
    pEverCashflowPositive: number;
    pFinalNetNegative: number;
    spendP10: number[];
    spendP50: number[];
    spendP90: number[];
    trials: number;
}

export interface ProjectionAssumptions {
    readonly evaluation: null | PhaseAssumptions;
    readonly funded: PhaseAssumptions;
    readonly horizonDays: number;
    readonly winrate: null | number;
}

export type PurchaseOutlook =
    | {
          available: Dollars;
          cost: PurchaseCostKind;
          kind: PurchaseOutlookKind.Nothing;
          limit: PurchaseLimitKind;
          needed: Dollars;
      }
    | {
          budget: Dollars;
          kind: PurchaseOutlookKind.AtRisk;
          needed: Dollars;
          windowDays: number;
      }
    | { kind: PurchaseOutlookKind.Covered };

export type WaitingLimit =
    | { days: number; kind: WaitingLimitKind.AtLeast; sessions: number }
    | {
          kind: WaitingLimitKind.Activation | WaitingLimitKind.Idle;
          sessions: number;
      }
    | { kind: WaitingLimitKind.Kept };
