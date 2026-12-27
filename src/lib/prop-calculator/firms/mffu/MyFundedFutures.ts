import {
    ConsistencyRule,
    ConsistencyScope,
    ContractLimitKind,
    contracts,
    DailyLossLimitKind,
    dollars,
    EodTrailingDrawdown,
    FirmId,
    fraction,
    IntradayTrailingDrawdown,
    LifetimeCapScope,
    MffuVariant,
    PayoutDayGateBasis,
    PayoutFloorEffect,
    type PlanInit,
    RetryKind,
    StaticDrawdown,
    TradingFirm,
} from '~/lib/prop-calculator/core';
import {
    flatContractLimits,
    lockThresholdAt,
    planLabel,
} from '~/lib/prop-calculator/firms/shared';

const BUILDER_EVAL_FEE = dollars(153);
const RAPID_EOD_EVAL_FEE = dollars(275);
const RAPID_MAX_FUNDED_WITHOUT_DAILY_LIMIT = 3;
const SIGNATURE_MAX_PAYOUTS = 5;
const SIGNATURE_TRADER_SHARE = fraction(0.8);
const SIGNATURE_REQUESTED_BEFORE_LIVE = 5000;
const LOCK_OFFSET = 100;
const PRO_PAYOUT_CALENDAR_DAYS = 14;
const PRO_ONE_TIME_EARLY_WITHDRAWAL = {
    maxProfitShare: fraction(0.6),
    minRequest: dollars(1000),
};

const RAPID_SIZES = [
    {
        accountSize: dollars(50_000),
        contractLimits: {
            evalMicros: contracts(50),
            evalMinis: contracts(5),
            fundedMicros: {
                kind: ContractLimitKind.Flat,
                maxContracts: contracts(50),
            },
            fundedMinis: {
                kind: ContractLimitKind.Flat,
                maxContracts: contracts(5),
            },
        },
        evalCost: 209,
        maxDrawdown: dollars(2000),
        minPayoutProfit: dollars(2100),
        profitTarget: dollars(3000),
    },
] as const;

const SIGNATURE_SIZES = [
    {
        accountSize: 10_000,
        evalCost: dollars(233),
        maxDrawdown: dollars(500),
        maxMinis: 1,
        profitTarget: dollars(1000),
    },
    {
        accountSize: 20_000,
        evalCost: dollars(467),
        maxDrawdown: dollars(1000),
        maxMinis: 2,
        profitTarget: dollars(2000),
    },
] as const;

const PRO_SIZES = [
    {
        accountSize: dollars(50_000),
        contractLimits: {
            evalMicros: contracts(30),
            evalMinis: contracts(3),
            fundedMicros: {
                kind: ContractLimitKind.Flat,
                maxContracts: contracts(5),
            },
            fundedMinis: {
                kind: ContractLimitKind.Flat,
                maxContracts: contracts(5),
            },
        },
        evalCost: 265,
        maxDrawdown: dollars(2000),
        minPayoutProfit: dollars(2100),
        profitTarget: dollars(3000),
    },
] as const;

type MffuProSize = (typeof PRO_SIZES)[number];
type MffuRapidSize = (typeof RAPID_SIZES)[number];
type MffuSignatureSize = (typeof SIGNATURE_SIZES)[number];

export class MyFundedFutures extends TradingFirm {
    readonly displayName = 'MyFundedFutures';
    readonly id = FirmId.Mffu;
    readonly plans = [
        ...RAPID_SIZES.map((s) => this.buildPlan(buildRapidPlan(s))),
        this.buildPlan(buildRapidEodPlan()),
        ...PRO_SIZES.map((s) => this.buildPlan(buildProPlan(s))),
        this.buildPlan(buildBuilderPlan()),
        ...SIGNATURE_SIZES.map((s) => this.buildPlan(buildSignaturePlan(s))),
    ];
    readonly website = 'https://myfundedfutures.com';
}

function buildBuilderPlan(): PlanInit {
    return {
        accountSize: dollars(50_000),
        consistency: new ConsistencyRule(
            ConsistencyScope.Funded,
            fraction(0.5),
        ),
        contractLimits: {
            evalMicros: contracts(40),
            evalMinis: contracts(4),
            fundedMicros: {
                kind: ContractLimitKind.Flat,
                maxContracts: contracts(40),
            },
            fundedMinis: {
                kind: ContractLimitKind.Flat,
                maxContracts: contracts(4),
            },
        },
        drawdown: new EodTrailingDrawdown({
            amount: dollars(2000),
            lock: {
                atProfit: dollars(2100),
                lockedThreshold: lockThresholdAt(LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: {
            amount: dollars(1000),
            kind: DailyLossLimitKind.Flat,
        },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: BUILDER_EVAL_FEE,
            reset: BUILDER_EVAL_FEE,
            retry: RetryKind.Rebuy,
        },
        id: {
            accountSize: 50_000,
            firm: FirmId.Mffu,
            variant: MffuVariant.Builder,
        },
        label: planLabel(50_000, 'Builder'),
        maxConsecutiveIdleDays: 7,
        maxFundedAccounts: 1,
        maxLifetimePayouts: 5,
        minDaysAfterPassForPayout: 2,
        minPayoutProfit: dollars(2600),
        minPayoutProfitPerCycle: dollars(500),
        minPayoutRequest: dollars(500),
        minTradingDays: 1,
        payoutLadder: {
            minRequestAmount: dollars(500),
            steps: [2000, 2000, 2000, 2000, 2000],
        },
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.8) },
        ],
        profitTarget: dollars(3000),
    };
}

function buildProPlan(size: MffuProSize): PlanInit {
    return {
        accountSize: size.accountSize,
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.5)),
        contractLimits: size.contractLimits,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(size.evalCost),
            reset: dollars(size.evalCost),
        },
        fundedDrawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: null,
                lockedThreshold: lockThresholdAt(LOCK_OFFSET),
            },
        }),
        id: {
            accountSize: 50_000,
            firm: FirmId.Mffu,
            variant: MffuVariant.Pro,
        },
        label: planLabel(size.accountSize, 'Pro'),
        lifetimeDollarCapScope: LifetimeCapScope.PerUserAcrossVariant,
        maxConsecutiveIdleDays: 7,
        maxFundedAccounts: 5,
        maxLifetimePayoutDollars: dollars(100_000),
        minDaysAfterPassForPayout: PRO_PAYOUT_CALENDAR_DAYS,
        minPayoutProfit: size.minPayoutProfit,
        minPayoutRequest: dollars(1000),
        minTradingDays: 2,
        oneTimeEarlyWithdrawal: PRO_ONE_TIME_EARLY_WITHDRAWAL,
        payoutDayGateBasis:
            PayoutDayGateBasis.CalendarDaysSinceFirstTradeOrPayout,
        payoutFloorEffect: PayoutFloorEffect.MoveToLockedFloor,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.8) },
        ],
        profitTarget: size.profitTarget,
    };
}

function buildRapidEodPlan(): PlanInit {
    const maxDrawdown = dollars(2000);
    return {
        accountSize: dollars(50_000),
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.3)),
        contractLimits: {
            evalMicros: contracts(30),
            evalMinis: contracts(3),
            fundedMicros: {
                kind: ContractLimitKind.Flat,
                maxContracts: contracts(30),
            },
            fundedMinis: {
                kind: ContractLimitKind.Flat,
                maxContracts: contracts(3),
            },
        },
        drawdown: new EodTrailingDrawdown({
            amount: maxDrawdown,
            lock: {
                atProfit: dollars(maxDrawdown + LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: RAPID_EOD_EVAL_FEE,
            reset: RAPID_EOD_EVAL_FEE,
        },
        id: {
            accountSize: 50_000,
            firm: FirmId.Mffu,
            variant: MffuVariant.RapidEod,
        },
        label: planLabel(50_000, 'Rapid EOD'),
        maxConsecutiveIdleDays: 7,
        maxFundedAccounts: 3,
        minDaysAfterPassForPayout: 1,
        minPayoutProfit: dollars(maxDrawdown + 100),
        minPayoutProfitPerCycle: dollars(500),
        minPayoutRequest: dollars(500),
        minTradingDays: 4,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.9) },
        ],
        profitTarget: dollars(3000),
    };
}

function buildRapidPlan(size: MffuRapidSize): PlanInit {
    return {
        accountSize: size.accountSize,
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.5)),
        contractLimits: size.contractLimits,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(size.evalCost),
            reset: dollars(size.evalCost),
            retry: RetryKind.Rebuy,
        },
        fundedDrawdown: new IntradayTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(LOCK_OFFSET),
            },
        }),
        id: {
            accountSize: 50_000,
            firm: FirmId.Mffu,
            variant: MffuVariant.Rapid,
        },
        label: planLabel(size.accountSize, 'Rapid'),
        maxConsecutiveIdleDays: 7,
        maxFundedAccounts: RAPID_MAX_FUNDED_WITHOUT_DAILY_LIMIT,
        minDaysAfterPassForPayout: 1,
        minPayoutProfit: size.minPayoutProfit,
        minPayoutRequest: dollars(500),
        minTradingDays: 2,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.9) },
        ],
        profitTarget: size.profitTarget,
    };
}

function buildSignaturePlan(size: MffuSignatureSize): PlanInit {
    return {
        accountSize: dollars(size.accountSize),
        consistency: null,
        contractLimits: flatContractLimits(size.maxMinis),
        drawdown: new StaticDrawdown({ amount: size.maxDrawdown }),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: size.evalCost,
            reset: size.evalCost,
            retry: RetryKind.Rebuy,
        },
        id: {
            accountSize: size.accountSize,
            firm: FirmId.Mffu,
            variant: MffuVariant.Signature,
        },
        label: planLabel(size.accountSize, 'Signature'),
        lifetimeDollarCapScope: LifetimeCapScope.PerAccount,
        maxConsecutiveIdleDays: 7,
        maxFundedAccounts: 1,
        maxLifetimePayoutDollars: dollars(
            SIGNATURE_REQUESTED_BEFORE_LIVE * SIGNATURE_TRADER_SHARE,
        ),
        maxLifetimePayouts: SIGNATURE_MAX_PAYOUTS,
        minDaysAfterPassForPayout: 0,
        minPayoutRequest: dollars(250),
        minTradingDays: 0,
        payoutTiers: [
            {
                thresholdProfit: dollars(0),
                traderShare: SIGNATURE_TRADER_SHARE,
            },
        ],
        profitTarget: size.profitTarget,
    };
}
