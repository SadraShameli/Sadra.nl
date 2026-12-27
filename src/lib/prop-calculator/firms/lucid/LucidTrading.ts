import {
    ConsistencyRule,
    ConsistencyScope,
    ContractLimitKind,
    type ContractLimits,
    contracts,
    type DailyLossLimitConfig,
    DailyLossLimitKind,
    type Dollars,
    dollars,
    EodTrailingDrawdown,
    type FeeSchedule,
    FirmId,
    fraction,
    IntradayTrailingDrawdown,
    LucidVariant,
    PayoutBuffer,
    PayoutFloorEffect,
    PlanAvailability,
    type PlanInit,
    profitShareMultiplier,
    TierBasis,
    TradingFirm,
} from '~/lib/prop-calculator/core';
import { lockThresholdAt, planLabel } from '~/lib/prop-calculator/firms/shared';

const PROFIT_TARGET_RATIO = 0.06;
const LOCK_OFFSET = 100;
const FIXED_DLL = dollars(1200);
const SCALING_DLL_SHARE = 0.6;
const INACTIVITY_CLOSURE_DAYS = 30;

const CONTRACT_LIMITS: ContractLimits = {
    evalMicros: contracts(40),
    evalMinis: contracts(4),
    fundedMicros: { kind: ContractLimitKind.Flat, maxContracts: contracts(40) },
    fundedMinis: { kind: ContractLimitKind.Flat, maxContracts: contracts(4) },
};

interface LucidCheckoutProduct {
    readonly dllOnPromo: number;
    readonly listPrice: number;
    readonly noDllAddOn: number;
}

interface LucidDllToggleSize {
    readonly accountSize: Dollars;
    readonly evaluation: LucidCheckoutProduct;
    readonly maxDrawdown: Dollars;
    readonly reset: LucidCheckoutProduct;
}

function checkoutPrice(
    product: LucidCheckoutProduct,
    dailyLossLimit: Dollars | null,
): Dollars {
    return dollars(
        product.listPrice + dllToggleAdjustment(product, dailyLossLimit),
    );
}

function dllToggleAdjustment(
    product: LucidCheckoutProduct,
    dailyLossLimit: Dollars | null,
): Dollars {
    return dollars(
        dailyLossLimit === null ? product.noDllAddOn : -product.dllOnPromo,
    );
}

function dllToggleFeesOf(
    size: LucidDllToggleSize,
    dailyLossLimit: Dollars | null,
): FeeSchedule {
    return {
        activation: dollars(0),
        monthlySubscription: dollars(0),
        oneTimeEval: checkoutPrice(size.evaluation, dailyLossLimit),
        reset: checkoutPrice(size.reset, dailyLossLimit),
        undiscountableEval: dllToggleAdjustment(
            size.evaluation,
            dailyLossLimit,
        ),
        undiscountableReset: dllToggleAdjustment(size.reset, dailyLossLimit),
    };
}

function flatDailyLossLimitOf(
    dailyLossLimit: Dollars | null,
): DailyLossLimitConfig {
    return dailyLossLimit === null
        ? { kind: DailyLossLimitKind.None }
        : { amount: dailyLossLimit, kind: DailyLossLimitKind.Flat };
}

function scalingDllAfterTrail(fixedDll: Dollars | null): DailyLossLimitConfig {
    return {
        afterLock: {
            kind: DailyLossLimitKind.PeakProfitShare,
            share: fraction(SCALING_DLL_SHARE),
        },
        beforeLock: flatDailyLossLimitOf(fixedDll),
        kind: DailyLossLimitKind.AfterThresholdLock,
    };
}

const DAILY_EOD_SIZES: readonly LucidDllToggleSize[] = [
    {
        accountSize: dollars(50_000),
        evaluation: { dllOnPromo: 5, listPrice: 165, noDllAddOn: 20 },
        maxDrawdown: dollars(2000),
        reset: { dllOnPromo: 5, listPrice: 115, noDllAddOn: 20 },
    },
];

const DAILY_INTRADAY_SIZES: readonly LucidDllToggleSize[] = [
    {
        accountSize: dollars(50_000),
        evaluation: { dllOnPromo: 5, listPrice: 136, noDllAddOn: 20 },
        maxDrawdown: dollars(2000),
        reset: { dllOnPromo: 5, listPrice: 95, noDllAddOn: 20 },
    },
];

const FLEX_FUNDED_CONTRACT_LIMITS = {
    fundedMicros: {
        kind: ContractLimitKind.Tiered,
        tierBasis: TierBasis.SessionOpenProfit,
        tiers: [
            { maxContracts: contracts(20), minBalance: dollars(0) },
            { maxContracts: contracts(30), minBalance: dollars(1000) },
            { maxContracts: contracts(40), minBalance: dollars(2000) },
        ],
    },
    fundedMinis: {
        kind: ContractLimitKind.Tiered,
        tierBasis: TierBasis.SessionOpenProfit,
        tiers: [
            { maxContracts: contracts(2), minBalance: dollars(0) },
            { maxContracts: contracts(3), minBalance: dollars(1000) },
            { maxContracts: contracts(4), minBalance: dollars(2000) },
        ],
    },
} as const;

const FLEX_SIZES: readonly LucidDllToggleSize[] = [
    {
        accountSize: dollars(50_000),
        evaluation: { dllOnPromo: 5, listPrice: 136, noDllAddOn: 10 },
        maxDrawdown: dollars(2000),
        reset: { dllOnPromo: 5, listPrice: 95, noDllAddOn: 10 },
    },
];

const PRO_SIZES: readonly LucidDllToggleSize[] = [
    {
        accountSize: dollars(50_000),
        evaluation: { dllOnPromo: 5, listPrice: 172, noDllAddOn: 20 },
        maxDrawdown: dollars(2000),
        reset: { dllOnPromo: 5, listPrice: 120, noDllAddOn: 20 },
    },
];

const DIRECT_SIZES = [
    { accountSize: dollars(50_000), evalCost: 515, maxDrawdown: dollars(2000) },
] as const;

const MAXX_SIZES = [
    {
        accountSize: dollars(50_000),
        evalCost: 180,
        maxDrawdown: dollars(2000),
        profitTarget: dollars(3000),
    },
] as const;

type LucidDirectSize = (typeof DIRECT_SIZES)[number];
type LucidMaxxSize = (typeof MAXX_SIZES)[number];

export class LucidTrading extends TradingFirm {
    readonly displayName = 'Lucid Trading';
    readonly id = FirmId.Lucid;
    readonly plans = [
        ...DAILY_EOD_SIZES.flatMap((s) => [
            this.buildPlan(buildDailyPlan(s, false, null)),
            this.buildPlan(buildDailyPlan(s, false, FIXED_DLL)),
        ]),
        ...DAILY_INTRADAY_SIZES.flatMap((s) => [
            this.buildPlan(buildDailyPlan(s, true, null)),
            this.buildPlan(buildDailyPlan(s, true, FIXED_DLL)),
        ]),
        ...FLEX_SIZES.flatMap((s) => [
            this.buildPlan(buildFlexPlan(s, null)),
            this.buildPlan(buildFlexPlan(s, FIXED_DLL)),
        ]),
        ...PRO_SIZES.flatMap((s) => [
            this.buildPlan(buildProPlan(s, FIXED_DLL)),
            this.buildPlan(buildProPlan(s, null)),
        ]),
        ...DIRECT_SIZES.map((s) => this.buildPlan(buildDirectPlan(s))),
        ...MAXX_SIZES.map((s) => this.buildPlan(buildMaxxPlan(s))),
    ];
    readonly website = 'https://lucidtrading.com';
}

const MAX_FUNDED_ACCOUNTS = 5;
const MAX_LIFETIME_PAYOUTS = 5;

function buildDailyPlan(
    size: LucidDllToggleSize,
    isIntraday: boolean,
    dailyLossLimit: Dollars | null,
): PlanInit {
    const variant = isIntraday
        ? dailyLossLimit === null
            ? LucidVariant.DailyIntraday
            : LucidVariant.DailyIntradayDll
        : dailyLossLimit === null
          ? LucidVariant.DailyEod
          : LucidVariant.DailyEodDll;
    const lock = {
        atProfit: dollars(size.maxDrawdown + LOCK_OFFSET),
        lockedThreshold: lockThresholdAt(LOCK_OFFSET),
    };
    return {
        accountSize: size.accountSize,
        availability: PlanAvailability.SaleUnconfirmed,
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.4)),
        contractLimits: CONTRACT_LIMITS,
        drawdown: isIntraday
            ? new IntradayTrailingDrawdown({ amount: size.maxDrawdown, lock })
            : new EodTrailingDrawdown({ amount: size.maxDrawdown, lock }),
        evalDailyLossLimit: flatDailyLossLimitOf(dailyLossLimit),
        fees: dllToggleFeesOf(size, dailyLossLimit),
        fundedDrawdown: new IntradayTrailingDrawdown({
            amount: size.maxDrawdown,
            lock,
        }),
        id: { accountSize: 50_000, firm: FirmId.Lucid, variant },
        label: planLabel(
            size.accountSize,
            `LucidDaily (${isIntraday ? 'Intraday' : 'EOD'}${
                dailyLossLimit === null ? '' : ', DLL'
            })`,
        ),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        minDaysAfterPassForPayout: 0,
        minPayoutProfit: dollars(0.01),
        minPayoutProfitPerCycle: dollars(0.01),
        minPayoutRequest: dollars(500),
        minTradingDays: 0,
        payoutBuffer: new PayoutBuffer(dollars(LOCK_OFFSET)),
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.9) },
        ],
        profitTarget: dollars(3000),
    };
}

function buildDirectPlan(size: LucidDirectSize): PlanInit {
    return {
        accountSize: size.accountSize,
        consistency: new ConsistencyRule(
            ConsistencyScope.Funded,
            fraction(0.2),
        ),
        contractLimits: CONTRACT_LIMITS,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: {
            amount: FIXED_DLL,
            kind: DailyLossLimitKind.Flat,
        },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(size.evalCost),
            reset: dollars(size.evalCost),
        },
        fundedDailyLossLimit: scalingDllAfterTrail(FIXED_DLL),
        id: {
            accountSize: 50_000,
            firm: FirmId.Lucid,
            variant: LucidVariant.Direct,
        },
        isInstantFunded: true,
        label: planLabel(size.accountSize, 'LucidDirect'),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        maxLifetimePayouts: MAX_LIFETIME_PAYOUTS,
        minDaysAfterPassForPayout: 0,
        minPayoutProfit: dollars(3000),
        minPayoutProfitPerCycle: dollars(2500),
        minPayoutRequest: dollars(500),
        minTradingDays: 0,
        payoutLadder: {
            capsAtLastStep: true,
            minRequestAmount: dollars(500),
            steps: [2000, 2000, 2000, 2500, 2500],
        },
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.9) },
        ],
        profitTarget: dollars(0),
    };
}

function buildFlexPlan(
    size: LucidDllToggleSize,
    dailyLossLimit: Dollars | null,
): PlanInit {
    const profitTarget = dollars(size.accountSize * PROFIT_TARGET_RATIO);
    return {
        accountSize: size.accountSize,
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.4)),
        contractLimits: {
            evalMicros: CONTRACT_LIMITS.evalMicros,
            evalMinis: CONTRACT_LIMITS.evalMinis,
            ...FLEX_FUNDED_CONTRACT_LIMITS,
        },
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: flatDailyLossLimitOf(dailyLossLimit),
        fees: dllToggleFeesOf(size, dailyLossLimit),
        id: {
            accountSize: 50_000,
            firm: FirmId.Lucid,
            variant:
                dailyLossLimit === null
                    ? LucidVariant.Flex
                    : LucidVariant.FlexDll,
        },
        label: planLabel(
            size.accountSize,
            dailyLossLimit === null ? 'LucidFlex' : 'LucidFlex (DLL)',
        ),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        maxLifetimePayouts: MAX_LIFETIME_PAYOUTS,
        minDaysAfterPassForPayout: 5,
        minPayoutProfit: dollars(0.01),
        minPayoutProfitPerCycle: dollars(0.01),
        minPayoutRequest: dollars(500),
        minQualifyingDayProfit: dollars(150),
        minTradingDays: 3,
        payoutFloorEffect: PayoutFloorEffect.LockAtPlanFloor,
        payoutProfitShare: profitShareMultiplier(0.5),
        payoutRequestCap: dollars(2000),
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.9) },
        ],
        profitTarget,
    };
}

function buildMaxxPlan(size: LucidMaxxSize): PlanInit {
    return {
        accountSize: size.accountSize,
        availability: PlanAvailability.CallUpOnly,
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.4)),
        drawdown: new EodTrailingDrawdown({ amount: size.maxDrawdown }),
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
                atProfit: dollars(size.maxDrawdown),
                lockedThreshold: lockThresholdAt(LOCK_OFFSET),
            },
        }),
        id: {
            accountSize: 50_000,
            firm: FirmId.Lucid,
            variant: LucidVariant.Maxx,
        },
        label: planLabel(size.accountSize, 'LucidMaxx'),
        maxFundedAccounts: 5,
        minTradingDays: 5,
        payoutFloorEffect: PayoutFloorEffect.LockAtPlanFloor,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.9) },
        ],
        profitTarget: size.profitTarget,
    };
}

function buildProPlan(
    size: LucidDllToggleSize,
    dailyLossLimit: Dollars | null,
): PlanInit {
    const profitTarget = dollars(size.accountSize * PROFIT_TARGET_RATIO);
    return {
        accountSize: size.accountSize,
        availability: PlanAvailability.SaleUnconfirmed,
        consistency: new ConsistencyRule(
            ConsistencyScope.Funded,
            fraction(0.4),
        ),
        contractLimits: CONTRACT_LIMITS,
        drawdown: new EodTrailingDrawdown({
            amount: size.maxDrawdown,
            lock: {
                atProfit: dollars(size.maxDrawdown + LOCK_OFFSET),
                lockedThreshold: lockThresholdAt(LOCK_OFFSET),
            },
        }),
        evalDailyLossLimit: flatDailyLossLimitOf(dailyLossLimit),
        fees: dllToggleFeesOf(size, dailyLossLimit),
        fundedDailyLossLimit:
            dailyLossLimit === null
                ? flatDailyLossLimitOf(null)
                : scalingDllAfterTrail(dailyLossLimit),
        id: {
            accountSize: 50_000,
            firm: FirmId.Lucid,
            variant:
                dailyLossLimit === null
                    ? LucidVariant.ProNoDll
                    : LucidVariant.Pro,
        },
        label: planLabel(
            size.accountSize,
            dailyLossLimit === null ? 'LucidPro (no DLL)' : 'LucidPro',
        ),
        maxConsecutiveIdleDays: INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        maxLifetimePayouts: MAX_LIFETIME_PAYOUTS,
        minDaysAfterPassForPayout: 0,
        minPayoutProfit: dollars(500),
        minPayoutProfitPerCycle: dollars(500),
        minPayoutRequest: dollars(500),
        minTradingDays: 1,
        payoutBuffer: new PayoutBuffer(dollars(LOCK_OFFSET)),
        payoutLadder: {
            capsAtLastStep: true,
            minRequestAmount: dollars(500),
            steps: [2000, 2500],
        },
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.9) },
        ],
        profitTarget,
    };
}
