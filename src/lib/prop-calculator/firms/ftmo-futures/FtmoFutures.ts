import {
    ConsistencyRule,
    ConsistencyScope,
    type ContractLimitConfig,
    ContractLimitKind,
    type ContractLimits,
    contracts,
    DailyLossLimitBreachEffect,
    type DailyLossLimitConfig,
    DailyLossLimitKind,
    type Dollars,
    dollars,
    EodTrailingDrawdown,
    FirmId,
    fraction,
    type Fraction0to1,
    FtmoFuturesVariant,
    type PlanId,
    type PlanInit,
    profitShareMultiplier,
    TierBasis,
    TradingFirm,
} from '~/lib/prop-calculator/core';
import { lockThresholdAt, planLabel } from '~/lib/prop-calculator/firms/shared';

const MIN_TRADING_DAYS = 0;
const MAX_FUNDED_ACCOUNTS = 3;
const TRADER_SHARE = fraction(0.9);
const MIN_PAYOUT_REQUEST = dollars(20);
const MIN_NEW_PROFIT_SHARE_OF_REQUEST = profitShareMultiplier(2);
const SIM_FUNDED_INACTIVITY_CLOSURE_DAYS = 30;
const RETAINED_PAYOUT_CUSHION = dollars(2000);
const MICROS_PER_MINI = 10;

type FtmoFuturesAccountSize = Extract<
    PlanId,
    { firm: FirmId.FtmoFutures }
>['accountSize'];

interface FtmoFuturesProduct {
    readonly dailyLossLimitBreach: DailyLossLimitBreachEffect;
    readonly hasEvalDailyLossLimit: boolean;
    readonly label: string;
    readonly maxBestDayShare: Fraction0to1;
    readonly qualifyingDaysPerCycle: number;
    readonly sizes: Record<FtmoFuturesAccountSize, FtmoFuturesProductSize>;
    readonly withdrawableProfitShare: Fraction0to1;
}

interface FtmoFuturesProductSize {
    readonly dailyLossLimit: Dollars;
    readonly maxDrawdown: Dollars;
    readonly minQualifyingDayProfit: Dollars;
    readonly monthlySubscription: Dollars;
    readonly payoutRequestCap: Dollars;
    readonly reset: Dollars;
}

interface FtmoFuturesSize {
    readonly evalMinis: number;
    readonly fundedMinisFromProfit: readonly (readonly [
        profit: number,
        minis: number,
    ])[];
    readonly profitTarget: Dollars;
}

const ACCOUNT_SIZES = [50_000, 100_000, 150_000] as const;

const SIZES: Record<FtmoFuturesAccountSize, FtmoFuturesSize> = {
    50_000: {
        evalMinis: 5,
        fundedMinisFromProfit: [
            [0, 2],
            [1000, 3],
            [2000, 5],
        ],
        profitTarget: dollars(3000),
    },
    100_000: {
        evalMinis: 10,
        fundedMinisFromProfit: [
            [0, 4],
            [1000, 5],
            [2000, 8],
            [3000, 10],
        ],
        profitTarget: dollars(6000),
    },
    150_000: {
        evalMinis: 15,
        fundedMinisFromProfit: [
            [0, 6],
            [1000, 8],
            [2000, 10],
            [3000, 12],
            [4500, 15],
        ],
        profitTarget: dollars(9000),
    },
};

const PRODUCTS: Record<FtmoFuturesVariant, FtmoFuturesProduct> = {
    [FtmoFuturesVariant.Growth]: {
        dailyLossLimitBreach: DailyLossLimitBreachEffect.Lockout,
        hasEvalDailyLossLimit: false,
        label: 'Growth',
        maxBestDayShare: fraction(0.4),
        qualifyingDaysPerCycle: 4,
        sizes: {
            50_000: {
                dailyLossLimit: dollars(1000),
                maxDrawdown: dollars(2000),
                minQualifyingDayProfit: dollars(150),
                monthlySubscription: dollars(119),
                payoutRequestCap: dollars(2500),
                reset: dollars(109),
            },
            100_000: {
                dailyLossLimit: dollars(2000),
                maxDrawdown: dollars(3000),
                minQualifyingDayProfit: dollars(300),
                monthlySubscription: dollars(169),
                payoutRequestCap: dollars(3000),
                reset: dollars(159),
            },
            150_000: {
                dailyLossLimit: dollars(3000),
                maxDrawdown: dollars(4500),
                minQualifyingDayProfit: dollars(450),
                monthlySubscription: dollars(229),
                payoutRequestCap: dollars(4000),
                reset: dollars(219),
            },
        },
        withdrawableProfitShare: fraction(0.5),
    },
    [FtmoFuturesVariant.Pro]: {
        dailyLossLimitBreach: DailyLossLimitBreachEffect.Terminate,
        hasEvalDailyLossLimit: true,
        label: 'Pro',
        maxBestDayShare: fraction(0.5),
        qualifyingDaysPerCycle: 5,
        sizes: {
            50_000: {
                dailyLossLimit: dollars(1000),
                maxDrawdown: dollars(3000),
                minQualifyingDayProfit: dollars(200),
                monthlySubscription: dollars(139),
                payoutRequestCap: dollars(5000),
                reset: dollars(129),
            },
            100_000: {
                dailyLossLimit: dollars(1500),
                maxDrawdown: dollars(4500),
                minQualifyingDayProfit: dollars(300),
                monthlySubscription: dollars(199),
                payoutRequestCap: dollars(6000),
                reset: dollars(189),
            },
            150_000: {
                dailyLossLimit: dollars(2000),
                maxDrawdown: dollars(6000),
                minQualifyingDayProfit: dollars(500),
                monthlySubscription: dollars(269),
                payoutRequestCap: dollars(8000),
                reset: dollars(259),
            },
        },
        withdrawableProfitShare: fraction(1),
    },
};

export class FtmoFutures extends TradingFirm {
    readonly displayName = 'FTMO Futures';
    readonly id = FirmId.FtmoFutures;
    readonly plans = ACCOUNT_SIZES.flatMap((accountSize) =>
        Object.values(FtmoFuturesVariant).map((variant) =>
            this.buildPlan(buildFtmoFuturesPlan(variant, accountSize)),
        ),
    );
    readonly website = 'https://ftmo.com/en/futures/';
}

function buildFtmoFuturesPlan(
    variant: FtmoFuturesVariant,
    accountSize: FtmoFuturesAccountSize,
): PlanInit {
    const product = PRODUCTS[variant];
    const productSize = product.sizes[accountSize];
    const size = SIZES[accountSize];
    const dailyLossLimit: DailyLossLimitConfig = {
        amount: productSize.dailyLossLimit,
        kind: DailyLossLimitKind.Flat,
    };
    return {
        accountSize: dollars(accountSize),
        consistency: new ConsistencyRule(
            ConsistencyScope.Both,
            product.maxBestDayShare,
        ),
        contractLimits: contractLimitsOf(size),
        drawdown: new EodTrailingDrawdown({
            amount: productSize.maxDrawdown,
            lock: {
                atProfit: productSize.maxDrawdown,
                lockedThreshold: lockThresholdAt(0),
            },
        }),
        evalDailyLossLimit: product.hasEvalDailyLossLimit
            ? dailyLossLimit
            : { kind: DailyLossLimitKind.None },
        evalDailyLossLimitBreach: product.hasEvalDailyLossLimit
            ? product.dailyLossLimitBreach
            : DailyLossLimitBreachEffect.Lockout,
        evalMaxConsecutiveIdleDays: null,
        fees: {
            activation: dollars(0),
            monthlySubscription: productSize.monthlySubscription,
            oneTimeEval: dollars(0),
            reset: productSize.reset,
        },
        fundedDailyLossLimit: dailyLossLimit,
        fundedDailyLossLimitBreach: product.dailyLossLimitBreach,
        id: { accountSize, firm: FirmId.FtmoFutures, variant },
        label: planLabel(accountSize, product.label),
        maxConsecutiveIdleDays: SIM_FUNDED_INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        minDaysAfterPassForPayout: product.qualifyingDaysPerCycle,
        minPayoutRequest: MIN_PAYOUT_REQUEST,
        minQualifyingDayProfit: productSize.minQualifyingDayProfit,
        minRetainedCushionOverride: RETAINED_PAYOUT_CUSHION,
        minTradingDays: MIN_TRADING_DAYS,
        payoutBalanceShareCap: product.withdrawableProfitShare,
        payoutProfitShare: MIN_NEW_PROFIT_SHARE_OF_REQUEST,
        payoutRequestCap: productSize.payoutRequestCap,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: TRADER_SHARE },
        ],
        profitTarget: size.profitTarget,
    };
}

function contractLimitsOf(size: FtmoFuturesSize): ContractLimits {
    const tiersOf = (perMini: number): ContractLimitConfig => ({
        kind: ContractLimitKind.Tiered,
        tierBasis: TierBasis.SessionOpenProfit,
        tiers: size.fundedMinisFromProfit.map(([profit, minis]) => ({
            maxContracts: contracts(minis * perMini),
            minBalance: dollars(profit),
        })),
    });
    return {
        evalMicros: contracts(size.evalMinis * MICROS_PER_MINI),
        evalMinis: contracts(size.evalMinis),
        fundedMicros: tiersOf(MICROS_PER_MINI),
        fundedMinis: tiersOf(1),
    };
}
