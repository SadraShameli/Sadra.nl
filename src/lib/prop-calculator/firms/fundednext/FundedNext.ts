import {
    type BasketDiscount,
    ConsistencyBasis,
    ConsistencyRule,
    ConsistencyScope,
    DailyLossLimitKind,
    type Dollars,
    dollars,
    EodTrailingDrawdown,
    FirmId,
    fraction,
    FundedNextVariant,
    KEPT_PASS,
    PayoutBuffer,
    PayoutCountTieredPayoutCap,
    PayoutFloorEffect,
    PlanAvailability,
    type PlanInit,
    QualifyingDaysMilestonePayoutCap,
    TradingFirm,
} from '~/lib/prop-calculator/core';
import {
    flatContractLimits,
    lockThresholdAt,
    planLabel,
} from '~/lib/prop-calculator/firms/shared';

const RAPID_LOCK_OFFSET = 100;
const RAPID_DAILY_BUFFER_OFFSET = 100;
const RAPID_DAILY_CYCLE_MIN_PROFIT = 500;
const RAPID_MIN_REQUEST = 250;
const RAPID_LATER_CAP_FROM_PAYOUT = 3;
const DIRECT_MAX_WITHDRAWALS = 5;
const DIRECT_CONSISTENCY_SHARE = 0.2;
const RAPID_DAILY_REWARD_SHARE = 0.9;
const RAPID_MAX_WITHDRAWALS = 5;
const RAPID_PRO_PAYOUT_CADENCE_DAYS = 3;
const FLEX_MAX_WITHDRAWALS = 5;
const FLEX_CYCLE_MIN_PROFIT = 500;
const FLEX_MIN_REQUEST = 250;

const LEGACY_BENCHMARK_DAY_MILESTONE = 30;
const LEGACY_CYCLE_MIN_PROFIT = 500;
const LEGACY_BEFORE_MILESTONE_SHARE_CAP = fraction(0.5);
const INACTIVITY_CLOSURE_DAYS = 30;

const FNL003_MAX_ACCOUNTS = 3;
const FNL003_CYCLE_MIN_PROFIT = 800;
const FNL003_MIN_REQUEST = 800;
const FNL003_MAX_REQUEST = 1200;
const FNL003_REWARD_SHARE = 0.9;
const FNL003_MAX_WITHDRAWALS = 5;
const FNL003_CONSISTENCY_SHARE = 0.2;
const FNL003_DAILY_LOSS_LIMIT = 1000;
const FNL003_FIRST_REWARD_WAIT_DAYS = 5;

const FLEX_SIZES = [
    {
        accountSize: 50_000,
        contractLimits: flatContractLimits(3),
        evalCost: 141.99,
        maxDrawdown: dollars(1500),
        minQualifyingDayProfit: dollars(200),
        payoutRequestCap: dollars(1500),
        profitTarget: dollars(2500),
        resetFee: 82.99,
    },
    {
        accountSize: 100_000,
        contractLimits: flatContractLimits(5),
        evalCost: 273.99,
        maxDrawdown: dollars(2500),
        minQualifyingDayProfit: dollars(200),
        payoutRequestCap: dollars(2500),
        profitTarget: dollars(5000),
        resetFee: 157.99,
    },
    {
        accountSize: 150_000,
        contractLimits: flatContractLimits(8),
        evalCost: 490.99,
        maxDrawdown: dollars(4000),
        minQualifyingDayProfit: dollars(250),
        payoutRequestCap: dollars(4000),
        profitTarget: dollars(8000),
        resetFee: 284.99,
    },
] as const;

const LEGACY_SIZES = [
    {
        accountSize: dollars(50_000),
        beforeMilestoneRequestCap: dollars(6000),
        contractLimits: flatContractLimits(3, 5),
        evalCost: 199.99,
        maxDrawdown: dollars(2000),
        profitTarget: dollars(3000),
        resetFee: 183.99,
    },
] as const;

const RAPID_PRO_SIZES = [
    {
        accountSize: 50_000,
        contractLimits: flatContractLimits(4),
        evalCost: 299.99,
        laterPayoutCap: dollars(1250),
        maxDrawdown: dollars(2000),
        payoutCap: dollars(1000),
        profitTarget: dollars(3000),
        resetFee: 172.99,
    },
    {
        accountSize: 100_000,
        contractLimits: flatContractLimits(6),
        evalCost: 483.99,
        laterPayoutCap: dollars(2500),
        maxDrawdown: dollars(2500),
        payoutCap: dollars(2000),
        profitTarget: dollars(5000),
        resetFee: 287.99,
    },
] as const;

const RAPID_PRO_DLL_ADD_ON_SIZES = [
    {
        accountSize: 50_000,
        contractLimits: flatContractLimits(4),
        dailyLossLimit: dollars(1000),
        evalCost: 259.98,
        laterPayoutCap: dollars(1250),
        maxDrawdown: dollars(2000),
        payoutCap: dollars(1000),
        profitTarget: dollars(3000),
        resetFee: 132.99,
    },
] as const;

const RAPID_DAILY_SIZES = [
    {
        accountSize: 50_000,
        contractLimits: flatContractLimits(4),
        dailyLossLimit: dollars(1000),
        evalCost: 299.99,
        laterPayoutCap: dollars(1250),
        maxDrawdown: dollars(2000),
        payoutCap: dollars(1000),
        profitTarget: dollars(3000),
        resetFee: 177.99,
    },
    {
        accountSize: 100_000,
        contractLimits: flatContractLimits(6),
        dailyLossLimit: dollars(1250),
        evalCost: 483.99,
        laterPayoutCap: dollars(2500),
        maxDrawdown: dollars(2500),
        payoutCap: dollars(2000),
        profitTarget: dollars(5000),
        resetFee: 287.99,
    },
] as const;

const DIRECT_SIZES = [
    {
        accountPrice: 249.99,
        accountSize: 50_000,
        contractLimits: flatContractLimits(3),
        dailyLossLimit: dollars(1000),
        maxDrawdown: dollars(2000),
        minPayoutRequest: dollars(800),
        payoutRequestCap: dollars(1200),
    },
    {
        accountPrice: 516.99,
        accountSize: 100_000,
        contractLimits: flatContractLimits(6),
        dailyLossLimit: dollars(2000),
        maxDrawdown: dollars(3500),
        minPayoutRequest: dollars(1500),
        payoutRequestCap: dollars(2000),
    },
    {
        accountPrice: 666.99,
        accountSize: 150_000,
        contractLimits: flatContractLimits(8),
        dailyLossLimit: dollars(3000),
        maxDrawdown: dollars(5000),
        minPayoutRequest: dollars(2000),
        payoutRequestCap: dollars(2500),
    },
] as const;

const FNL003_SIZES = [
    {
        accountPrice: 149.99,
        accountSize: dollars(50_000),
        contractLimits: flatContractLimits(3, 3),
        maxDrawdown: dollars(2000),
    },
] as const;

type FunctionDirectSize = (typeof DIRECT_SIZES)[number];
type FunctionFlexSize = (typeof FLEX_SIZES)[number];
type FunctionFnl003Size = (typeof FNL003_SIZES)[number];
type FunctionLegacySize = (typeof LEGACY_SIZES)[number];
type FunctionRapidDailySize = (typeof RAPID_DAILY_SIZES)[number];
type FunctionRapidProDllAddOnSize = (typeof RAPID_PRO_DLL_ADD_ON_SIZES)[number];
type FunctionRapidProSize = (typeof RAPID_PRO_SIZES)[number];

export class FundedNext extends TradingFirm {
    readonly displayName = 'FundedNext';
    readonly id = FirmId.FundedNext;
    readonly plans = [
        ...DIRECT_SIZES.map((s) => this.buildPlan(buildDirectPlan(s))),
        ...FLEX_SIZES.map((s) => this.buildPlan(buildFlexPlan(s))),
        ...LEGACY_SIZES.map((s) => this.buildPlan(buildLegacyPlan(s))),
        ...RAPID_PRO_SIZES.map((s) => this.buildPlan(buildRapidProPlan(s))),
        ...RAPID_PRO_DLL_ADD_ON_SIZES.map((s) =>
            this.buildPlan(buildRapidProDllAddOnPlan(s)),
        ),
        ...RAPID_DAILY_SIZES.map((s) => this.buildPlan(buildRapidDailyPlan(s))),
        ...FNL003_SIZES.map((s) => this.buildPlan(buildFnl003Plan(s))),
    ];
    readonly website = 'https://fundednext.com';
}

const MAX_FUNDED_ACCOUNTS = 5;

const BASKET_DISCOUNT: BasketDiscount = {
    basketSize: 10,
    positions: [
        { percent: fraction(0.15), position: 5 },
        { percent: fraction(0.3), position: 10 },
    ],
};

function buildDirectPlan(size: FunctionDirectSize): PlanInit {
    return {
        accountSize: dollars(size.accountSize),
        consistency: new ConsistencyRule(
            ConsistencyScope.Funded,
            fraction(DIRECT_CONSISTENCY_SHARE),
            ConsistencyBasis.Perpetual,
        ),
        contractLimits: size.contractLimits,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + RAPID_LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(RAPID_LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(size.accountPrice),
            reset: dollars(0),
        },
        fundedDailyLossLimit: {
            amount: size.dailyLossLimit,
            kind: DailyLossLimitKind.Flat,
        },
        id: {
            accountSize: size.accountSize,
            firm: FirmId.FundedNext,
            variant: FundedNextVariant.Direct,
        },
        isInstantFunded: true,
        label: planLabel(size.accountSize, 'Direct'),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        maxLifetimePayouts: DIRECT_MAX_WITHDRAWALS,
        minDaysAfterPassForPayout: 0,
        minPayoutRequest: size.minPayoutRequest,
        minTradingDays: 0,
        payoutBuffer: new PayoutBuffer(dollars(RAPID_LOCK_OFFSET)),
        payoutFloorEffect: PayoutFloorEffect.LockAtPlanFloor,
        payoutRequestCap: size.payoutRequestCap,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.9) },
        ],
        profitTarget: dollars(0),
    };
}

function buildFlexPlan(size: FunctionFlexSize): PlanInit {
    return {
        accountSize: dollars(size.accountSize),
        activationWindow: KEPT_PASS,
        basketDiscount: BASKET_DISCOUNT,
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.4)),
        contractLimits: size.contractLimits,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + RAPID_LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(RAPID_LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(size.evalCost),
            reset: dollars(size.resetFee),
        },
        id: {
            accountSize: size.accountSize,
            firm: FirmId.FundedNext,
            variant: FundedNextVariant.Flex,
        },
        label: planLabel(size.accountSize, 'Flex'),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        maxLifetimePayouts: FLEX_MAX_WITHDRAWALS,
        minDaysAfterPassForPayout: 5,
        minPayoutProfit: dollars(FLEX_CYCLE_MIN_PROFIT),
        minPayoutProfitPerCycle: dollars(FLEX_CYCLE_MIN_PROFIT),
        minPayoutRequest: dollars(FLEX_MIN_REQUEST),
        minQualifyingDayProfit: size.minQualifyingDayProfit,
        minTradingDays: 0,
        payoutBalanceShareCap: fraction(0.5),
        payoutFloorEffect: PayoutFloorEffect.LockAtPlanFloor,
        payoutRequestCap: size.payoutRequestCap,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.95) },
        ],
        profitTarget: size.profitTarget,
    };
}

function buildFnl003Plan(size: FunctionFnl003Size): PlanInit {
    return {
        accountSize: size.accountSize,
        availability: PlanAvailability.Discontinued,
        consistency: new ConsistencyRule(
            ConsistencyScope.Funded,
            fraction(FNL003_CONSISTENCY_SHARE),
            ConsistencyBasis.Perpetual,
        ),
        contractLimits: size.contractLimits,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + RAPID_LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(RAPID_LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(size.accountPrice),
            reset: dollars(0),
        },
        fundedDailyLossLimit: {
            amount: dollars(FNL003_DAILY_LOSS_LIMIT),
            kind: DailyLossLimitKind.Flat,
        },
        id: {
            accountSize: 50_000,
            firm: FirmId.FundedNext,
            variant: FundedNextVariant.Fnl003,
        },
        isInstantFunded: true,
        label: planLabel(size.accountSize, 'FNL:003 Instant'),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: FNL003_MAX_ACCOUNTS,
        maxLifetimePayouts: FNL003_MAX_WITHDRAWALS,
        minDaysAfterPassForPayout: FNL003_FIRST_REWARD_WAIT_DAYS,
        minDaysAfterPassForPayoutPerCycle: 0,
        minPayoutProfit: dollars(
            size.maxDrawdown + RAPID_LOCK_OFFSET + FNL003_CYCLE_MIN_PROFIT,
        ),
        minPayoutProfitPerCycle: dollars(FNL003_CYCLE_MIN_PROFIT),
        minPayoutRequest: dollars(FNL003_MIN_REQUEST),
        minTradingDays: 0,
        payoutBuffer: new PayoutBuffer(dollars(RAPID_LOCK_OFFSET)),
        payoutRequestCap: dollars(FNL003_MAX_REQUEST),
        payoutTiers: [
            {
                thresholdProfit: dollars(0),
                traderShare: fraction(FNL003_REWARD_SHARE),
            },
        ],
        profitTarget: dollars(0),
    };
}

function buildLegacyPlan(size: FunctionLegacySize): PlanInit {
    return {
        accountSize: size.accountSize,
        activationWindow: KEPT_PASS,
        availability: PlanAvailability.SaleUnconfirmed,
        basketDiscount: BASKET_DISCOUNT,
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.4)),
        contractLimits: size.contractLimits,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: size.maxDrawdown,
                lockedThreshold: lockThresholdAt(0),
            },
        }),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(size.evalCost),
            reset: dollars(size.resetFee),
        },
        fullWithdrawalHardBreach: true,
        id: {
            accountSize: 50_000,
            firm: FirmId.FundedNext,
            variant: FundedNextVariant.Legacy,
        },
        label: planLabel(size.accountSize, 'Legacy'),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        minDaysAfterPassForPayout: 5,
        minPayoutProfit: dollars(LEGACY_CYCLE_MIN_PROFIT),
        minPayoutProfitPerCycle: dollars(LEGACY_CYCLE_MIN_PROFIT),
        minPayoutRequest: dollars(250),
        minQualifyingDayProfit: dollars(200),
        minTradingDays: 0,
        payoutCapOverride: new QualifyingDaysMilestonePayoutCap({
            afterMilestone: { balanceShareCap: null, requestCap: null },
            beforeMilestone: {
                balanceShareCap: LEGACY_BEFORE_MILESTONE_SHARE_CAP,
                requestCap: size.beforeMilestoneRequestCap,
            },
            milestoneQualifyingDays: LEGACY_BENCHMARK_DAY_MILESTONE,
        }),
        payoutFloorEffect: PayoutFloorEffect.LockAtPlanFloor,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.8) },
        ],
        profitTarget: size.profitTarget,
    };
}

function buildRapidDailyPlan(size: FunctionRapidDailySize): PlanInit {
    return {
        accountSize: dollars(size.accountSize),
        activationWindow: KEPT_PASS,
        basketDiscount: BASKET_DISCOUNT,
        consistency: null,
        contractLimits: size.contractLimits,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + RAPID_LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(RAPID_LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: {
            amount: size.dailyLossLimit,
            kind: DailyLossLimitKind.Flat,
        },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(size.evalCost),
            reset: dollars(size.resetFee),
        },
        id: {
            accountSize: size.accountSize,
            firm: FirmId.FundedNext,
            variant: FundedNextVariant.RapidDaily,
        },
        label: planLabel(size.accountSize, 'Rapid Daily'),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        maxLifetimePayouts: RAPID_MAX_WITHDRAWALS,
        minDaysAfterPassForPayout: 0,
        minPayoutProfit: dollars(RAPID_DAILY_CYCLE_MIN_PROFIT),
        minPayoutProfitPerCycle: dollars(RAPID_DAILY_CYCLE_MIN_PROFIT),
        minPayoutRequest: dollars(RAPID_MIN_REQUEST),
        minTradingDays: 0,
        payoutBuffer: new PayoutBuffer(dollars(RAPID_DAILY_BUFFER_OFFSET)),
        payoutCapOverride: rapidPayoutCapOf(size),
        payoutFloorEffect: PayoutFloorEffect.LockAtPlanFloor,
        payoutTiers: [
            {
                thresholdProfit: dollars(0),
                traderShare: fraction(RAPID_DAILY_REWARD_SHARE),
            },
        ],
        profitTarget: size.profitTarget,
    };
}

function buildRapidProDllAddOnPlan(
    size: FunctionRapidProDllAddOnSize,
): PlanInit {
    return {
        accountSize: dollars(size.accountSize),
        activationWindow: KEPT_PASS,
        basketDiscount: BASKET_DISCOUNT,
        consistency: new ConsistencyRule(
            ConsistencyScope.Funded,
            fraction(0.4),
        ),
        contractLimits: size.contractLimits,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + RAPID_LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(RAPID_LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: {
            amount: size.dailyLossLimit,
            kind: DailyLossLimitKind.Flat,
        },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(size.evalCost),
            reset: dollars(size.resetFee),
        },
        fundedDailyLossLimit: {
            amount: size.dailyLossLimit,
            kind: DailyLossLimitKind.Flat,
        },
        id: {
            accountSize: size.accountSize,
            firm: FirmId.FundedNext,
            variant: FundedNextVariant.RapidProDllAddOn,
        },
        label: planLabel(size.accountSize, 'Rapid Pro (DLL Add-On)'),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        maxLifetimePayouts: RAPID_MAX_WITHDRAWALS,
        minDaysAfterPassForPayout: RAPID_PRO_PAYOUT_CADENCE_DAYS,
        minPayoutProfit: dollars(500),
        minPayoutProfitPerCycle: dollars(500),
        minPayoutRequest: dollars(RAPID_MIN_REQUEST),
        minTradingDays: 0,
        payoutCapOverride: rapidPayoutCapOf(size),
        payoutFloorEffect: PayoutFloorEffect.LockAtPlanFloor,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.9) },
        ],
        profitTarget: size.profitTarget,
    };
}

function buildRapidProPlan(size: FunctionRapidProSize): PlanInit {
    return {
        accountSize: dollars(size.accountSize),
        activationWindow: KEPT_PASS,
        basketDiscount: BASKET_DISCOUNT,
        consistency: new ConsistencyRule(
            ConsistencyScope.Funded,
            fraction(0.4),
        ),
        contractLimits: size.contractLimits,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + RAPID_LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(RAPID_LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(size.evalCost),
            reset: dollars(size.resetFee),
        },
        id: {
            accountSize: size.accountSize,
            firm: FirmId.FundedNext,
            variant: FundedNextVariant.RapidPro,
        },
        label: planLabel(size.accountSize, 'Rapid Pro'),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        maxLifetimePayouts: RAPID_MAX_WITHDRAWALS,
        minDaysAfterPassForPayout: RAPID_PRO_PAYOUT_CADENCE_DAYS,
        minPayoutProfit: dollars(500),
        minPayoutProfitPerCycle: dollars(500),
        minPayoutRequest: dollars(RAPID_MIN_REQUEST),
        minTradingDays: 0,
        payoutCapOverride: rapidPayoutCapOf(size),
        payoutFloorEffect: PayoutFloorEffect.LockAtPlanFloor,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.9) },
        ],
        profitTarget: size.profitTarget,
    };
}

function rapidPayoutCapOf(size: {
    readonly laterPayoutCap: Dollars;
    readonly payoutCap: Dollars;
}): PayoutCountTieredPayoutCap {
    return new PayoutCountTieredPayoutCap([
        {
            fromPayoutIndex: 0,
            regime: { balanceShareCap: null, requestCap: size.payoutCap },
        },
        {
            fromPayoutIndex: RAPID_LATER_CAP_FROM_PAYOUT,
            regime: { balanceShareCap: null, requestCap: size.laterPayoutCap },
        },
    ]);
}
