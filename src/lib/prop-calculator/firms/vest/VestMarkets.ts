import {
    DailyLossLimitBreachEffect,
    type DailyLossLimitConfig,
    DailyLossLimitKind,
    type Dollars,
    dollars,
    FirmId,
    fraction,
    type Fraction0to1,
    type PlanInit,
    RetryKind,
    StaticDrawdown,
    TradingFirm,
    VestVariant,
} from '~/lib/prop-calculator/core';
import { planLabel } from '~/lib/prop-calculator/firms/shared';

const ACCOUNT_SIZE = 50_000;
const MAX_FUNDED_ACCOUNTS = 10;
const MIN_TRADING_DAYS = 0;

interface VestProduct {
    readonly dailyLossLimitPercent: Fraction0to1 | null;
    readonly drawdownPercent: Fraction0to1;
    readonly evalFee: Dollars;
    readonly profitTargetPercent: Fraction0to1;
    readonly traderShare: Fraction0to1;
}

const PRODUCTS: Record<VestVariant, VestProduct> = {
    [VestVariant.Dd6Dll3Target10Split95]: {
        dailyLossLimitPercent: fraction(0.03),
        drawdownPercent: fraction(0.06),
        evalFee: dollars(530),
        profitTargetPercent: fraction(0.1),
        traderShare: fraction(0.95),
    },
    [VestVariant.Dd8Dll3Target5Split95]: {
        dailyLossLimitPercent: fraction(0.03),
        drawdownPercent: fraction(0.08),
        evalFee: dollars(1140),
        profitTargetPercent: fraction(0.05),
        traderShare: fraction(0.95),
    },
    [VestVariant.Dd8Dll3Target10Split80]: {
        dailyLossLimitPercent: fraction(0.03),
        drawdownPercent: fraction(0.08),
        evalFee: dollars(560),
        profitTargetPercent: fraction(0.1),
        traderShare: fraction(0.8),
    },
    [VestVariant.Dd8Dll3Target10Split95]: {
        dailyLossLimitPercent: fraction(0.03),
        drawdownPercent: fraction(0.08),
        evalFee: dollars(710),
        profitTargetPercent: fraction(0.1),
        traderShare: fraction(0.95),
    },
    [VestVariant.Dd8Dll3Target15Split95]: {
        dailyLossLimitPercent: fraction(0.03),
        drawdownPercent: fraction(0.08),
        evalFee: dollars(570),
        profitTargetPercent: fraction(0.15),
        traderShare: fraction(0.95),
    },
    [VestVariant.Dd8Dll3Target20Split95]: {
        dailyLossLimitPercent: fraction(0.03),
        drawdownPercent: fraction(0.08),
        evalFee: dollars(440),
        profitTargetPercent: fraction(0.2),
        traderShare: fraction(0.95),
    },
    [VestVariant.Dd8NoDllTarget10Split95]: {
        dailyLossLimitPercent: null,
        drawdownPercent: fraction(0.08),
        evalFee: dollars(1570),
        profitTargetPercent: fraction(0.1),
        traderShare: fraction(0.95),
    },
};

export class VestMarkets extends TradingFirm {
    readonly displayName = 'Vest Markets';
    readonly id = FirmId.Vest;
    readonly plans = Object.values(VestVariant).map((variant) =>
        this.buildPlan(buildVestPlan(variant)),
    );
    readonly website = 'https://vestmarkets.com/';
}

function buildVestPlan(variant: VestVariant): PlanInit {
    const product = PRODUCTS[variant];
    const dailyLossLimit = dailyLossLimitOf(product);
    const breach =
        dailyLossLimit.kind === DailyLossLimitKind.None
            ? DailyLossLimitBreachEffect.Lockout
            : DailyLossLimitBreachEffect.Terminate;
    const drawdown = new StaticDrawdown({
        amount: dollars(ACCOUNT_SIZE * product.drawdownPercent),
    });
    return {
        accountSize: dollars(ACCOUNT_SIZE),
        consistency: null,
        drawdown,
        evalDailyLossLimit: dailyLossLimit,
        evalDailyLossLimitBreach: breach,
        evalMaxConsecutiveIdleDays: null,
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: product.evalFee,
            reset: product.evalFee,
            retry: RetryKind.Rebuy,
        },
        fundedDailyLossLimit: dailyLossLimit,
        fundedDailyLossLimitBreach: breach,
        fundedDrawdown: drawdown,
        id: {
            accountSize: ACCOUNT_SIZE,
            firm: FirmId.Vest,
            variant,
        },
        label: planLabel(ACCOUNT_SIZE, planSuffix(product)),
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        minDaysAfterPassForPayout: 0,
        minTradingDays: MIN_TRADING_DAYS,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: product.traderShare },
        ],
        profitTarget: dollars(ACCOUNT_SIZE * product.profitTargetPercent),
    };
}

function dailyLossLimitOf(product: VestProduct): DailyLossLimitConfig {
    return product.dailyLossLimitPercent === null
        ? { kind: DailyLossLimitKind.None }
        : {
              amount: dollars(ACCOUNT_SIZE * product.dailyLossLimitPercent),
              kind: DailyLossLimitKind.Flat,
          };
}

function planSuffix(product: VestProduct): string {
    const dll =
        product.dailyLossLimitPercent === null
            ? 'no DLL'
            : `${Math.round(product.dailyLossLimitPercent * 100)}% DLL`;
    return `${Math.round(product.drawdownPercent * 100)}% DD, ${dll}, ${Math.round(product.profitTargetPercent * 100)}% target, ${Math.round(product.traderShare * 100)}% split`;
}
