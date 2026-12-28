import {
    type ActivationWindow,
    ActivationWindowKind,
    AlphaFuturesVariant,
    ConsistencyBasis,
    ConsistencyBoundary,
    ConsistencyNonPositiveProfit,
    ConsistencyRule,
    ConsistencyScope,
    ConsistencyViolationEffect,
    ContractLimitKind,
    contracts,
    DailyLossLimitKind,
    type Dollars,
    dollars,
    EodTrailingDrawdown,
    FirmId,
    fraction,
    FundedResetEligibility,
    type FundedResetPolicy,
    type PayoutCountSplitTier,
    PayoutProfitPool,
    type PayoutTier,
    type PlanInit,
    TradingFirm,
} from '~/lib/prop-calculator/core';
import { lockThresholdAt, planLabel } from '~/lib/prop-calculator/firms/shared';

const ZERO_SIZES = [
    {
        accountSize: dollars(50_000),
        dailyLossLimit: dollars(1000),
        maxDrawdown: dollars(2000),
        minPayoutRequest: dollars(200),
        monthlyFee: 169,
        payoutRequestCap: dollars(1500),
        profitTarget: dollars(3000),
        qualifiedResetFee: dollars(499),
        resetFee: 149,
    },
] as const;

const ADVANCED_SIZES = [
    {
        accountSize: dollars(50_000),
        fundedMaxDrawdown: dollars(2000),
        maxDrawdown: dollars(1750),
        minPayoutRequest: dollars(1000),
        monthlyFee: 209,
        payoutRequestCap: dollars(15_000),
        profitTarget: dollars(4000),
        resetFee: 189,
    },
] as const;

const STANDARD_SIZES = [
    {
        accountSize: dollars(50_000),
        maxDrawdown: dollars(2000),
        minPayoutRequest: dollars(500),
        monthlyFee: 149,
        payoutRequestCap: dollars(3000),
        profitTarget: dollars(3000),
        qualifiedResetFee: dollars(599),
        resetFee: 129,
    },
] as const;

const QUALIFIED_FIRST_PAYOUT_TIERS: readonly PayoutTier[] = [
    { thresholdProfit: dollars(0), traderShare: fraction(0.7) },
];

const QUALIFIED_LATER_PAYOUT_TIERS: readonly PayoutCountSplitTier[] = [
    {
        fromPayoutIndex: 2,
        tiers: [{ thresholdProfit: dollars(0), traderShare: fraction(0.8) }],
    },
    {
        fromPayoutIndex: 4,
        tiers: [{ thresholdProfit: dollars(0), traderShare: fraction(0.9) }],
    },
];

const QUALIFIED_CONSISTENCY = new ConsistencyRule(
    ConsistencyScope.Funded,
    fraction(0.4),
    ConsistencyBasis.Cycle,
    ConsistencyViolationEffect.Fail,
    ConsistencyBoundary.Inclusive,
    ConsistencyNonPositiveProfit.Violates,
);

const QUALIFIED_PAYOUT_RULES = {
    minDaysAfterPassForPayout: 5,
    minQualifyingDayProfit: dollars(200),
    payoutBalanceShareCap: fraction(0.5),
    payoutProfitPool: PayoutProfitPool.AccountProfit,
    payoutTiers: QUALIFIED_FIRST_PAYOUT_TIERS,
    payoutTiersFromPayout: QUALIFIED_LATER_PAYOUT_TIERS,
} satisfies Partial<PlanInit>;

const QUALIFIED_RESET_RULES = {
    eligibility: FundedResetEligibility.NoPayoutEverRequested,
    label: 'Qualified Reset',
    maxPerAccount: 2,
    windowCalendarDays: 7,
} satisfies Omit<FundedResetPolicy, 'fee'>;

type AfAdvancedSize = (typeof ADVANCED_SIZES)[number];
type AfStandardSize = (typeof STANDARD_SIZES)[number];
type AfZeroSize = (typeof ZERO_SIZES)[number];

const ADVANCED_CONTRACT_LIMITS = {
    evalMicros: contracts(50),
    evalMinis: contracts(5),
    fundedMicros: { kind: ContractLimitKind.Flat, maxContracts: contracts(50) },
    fundedMinis: { kind: ContractLimitKind.Flat, maxContracts: contracts(5) },
} as const;

const STANDARD_CONTRACT_LIMITS = {
    evalMicros: contracts(50),
    evalMinis: contracts(5),
    fundedMicros: {
        kind: ContractLimitKind.Tiered,
        tiers: [
            { maxContracts: contracts(20), minBalance: dollars(0) },
            { maxContracts: contracts(30), minBalance: dollars(1500) },
            { maxContracts: contracts(50), minBalance: dollars(2000) },
        ],
    },
    fundedMinis: {
        kind: ContractLimitKind.Tiered,
        tiers: [
            { maxContracts: contracts(2), minBalance: dollars(0) },
            { maxContracts: contracts(3), minBalance: dollars(1500) },
            { maxContracts: contracts(5), minBalance: dollars(2000) },
        ],
    },
} as const;

const ZERO_EVAL_CONTRACT_LIMITS = {
    evalMicros: contracts(30),
    evalMinis: contracts(3),
};

const ZERO_FUNDED_CONTRACT_LIMITS = {
    fundedMicros: {
        kind: ContractLimitKind.Tiered,
        tiers: [
            { maxContracts: contracts(10), minBalance: dollars(0) },
            { maxContracts: contracts(20), minBalance: dollars(1500) },
            { maxContracts: contracts(30), minBalance: dollars(2000) },
        ],
    },
    fundedMinis: {
        kind: ContractLimitKind.Tiered,
        tiers: [
            { maxContracts: contracts(1), minBalance: dollars(0) },
            { maxContracts: contracts(2), minBalance: dollars(1500) },
            { maxContracts: contracts(3), minBalance: dollars(2000) },
        ],
    },
} as const;

const ACTIVATION_WINDOW: ActivationWindow = {
    days: 30,
    kind: ActivationWindowKind.Closes,
};

export class AlphaFutures extends TradingFirm {
    readonly displayName = 'Alpha Futures';
    readonly id = FirmId.AlphaFutures;
    readonly plans = [
        ...ZERO_SIZES.map((s) => this.buildPlan(buildZeroPlan(s))),
        ...STANDARD_SIZES.map((s) => this.buildPlan(buildStandardPlan(s))),
        ...ADVANCED_SIZES.map((s) => this.buildPlan(buildAdvancedPlan(s))),
    ];
    readonly website = 'https://alpha-futures.com';
}

function buildAdvancedPlan(size: AfAdvancedSize): PlanInit {
    return {
        accountSize: size.accountSize,
        activationWindow: ACTIVATION_WINDOW,
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.4)),
        contractLimits: ADVANCED_CONTRACT_LIMITS,
        drawdown: trailingLockedAtStart(size.maxDrawdown),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(size.monthlyFee),
            oneTimeEval: dollars(0),
            reset: dollars(size.resetFee),
        },
        fundedDrawdown: trailingLockedAtStart(size.fundedMaxDrawdown),
        id: {
            accountSize: 50_000,
            firm: FirmId.AlphaFutures,
            variant: AlphaFuturesVariant.Advanced,
        },
        label: planLabel(size.accountSize, 'Advanced'),
        maxFundedAccounts: 3,
        minPayoutRequest: size.minPayoutRequest,
        minTradingDays: 3,
        payoutRequestCap: size.payoutRequestCap,
        profitTarget: size.profitTarget,
        ...QUALIFIED_PAYOUT_RULES,
    };
}

function buildStandardPlan(size: AfStandardSize): PlanInit {
    return {
        accountSize: size.accountSize,
        activationWindow: ACTIVATION_WINDOW,
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.5)),
        contractLimits: STANDARD_CONTRACT_LIMITS,
        drawdown: trailingLockedAtStart(size.maxDrawdown),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(size.monthlyFee),
            oneTimeEval: dollars(0),
            reset: dollars(size.resetFee),
        },
        fundedConsistency: { kind: 'set', rule: QUALIFIED_CONSISTENCY },
        fundedDailyLossLimit: {
            amount: dollars(1000),
            kind: DailyLossLimitKind.Flat,
        },
        fundedReset: { ...QUALIFIED_RESET_RULES, fee: size.qualifiedResetFee },
        id: {
            accountSize: 50_000,
            firm: FirmId.AlphaFutures,
            variant: AlphaFuturesVariant.Standard,
        },
        label: planLabel(size.accountSize, 'Standard'),
        maxFundedAccounts: 5,
        minPayoutRequest: size.minPayoutRequest,
        minTradingDays: 2,
        payoutRequestCap: size.payoutRequestCap,
        profitTarget: size.profitTarget,
        ...QUALIFIED_PAYOUT_RULES,
    };
}

function buildZeroPlan(size: AfZeroSize): PlanInit {
    return {
        accountSize: size.accountSize,
        activationWindow: ACTIVATION_WINDOW,
        consistency: QUALIFIED_CONSISTENCY,
        contractLimits: {
            ...ZERO_EVAL_CONTRACT_LIMITS,
            ...ZERO_FUNDED_CONTRACT_LIMITS,
        },
        drawdown: trailingLockedAtStart(size.maxDrawdown),
        evalDailyLossLimit: {
            amount: size.dailyLossLimit,
            kind: DailyLossLimitKind.Flat,
        },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(size.monthlyFee),
            oneTimeEval: dollars(0),
            reset: dollars(size.resetFee),
        },
        fundedReset: { ...QUALIFIED_RESET_RULES, fee: size.qualifiedResetFee },
        id: {
            accountSize: 50_000,
            firm: FirmId.AlphaFutures,
            variant: AlphaFuturesVariant.Zero,
        },
        label: planLabel(size.accountSize, 'Zero'),
        maxFundedAccounts: 5,
        minPayoutRequest: size.minPayoutRequest,
        minTradingDays: 1,
        payoutRequestCap: size.payoutRequestCap,
        profitTarget: size.profitTarget,
        ...QUALIFIED_PAYOUT_RULES,
    };
}

function trailingLockedAtStart(amount: Dollars): EodTrailingDrawdown {
    return new EodTrailingDrawdown({
        amount,
        lock: { atProfit: amount, lockedThreshold: lockThresholdAt(0) },
    });
}
