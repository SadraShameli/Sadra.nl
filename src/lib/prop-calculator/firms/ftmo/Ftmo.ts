import {
    ConsistencyRule,
    ConsistencyScope,
    DailyLossLimitBreachEffect,
    type DailyLossLimitConfig,
    DailyLossLimitKind,
    dollars,
    EodTrailingDrawdown,
    FirmId,
    fraction,
    FtmoVariant,
    PayoutDayGateBasis,
    PayoutFloorEffect,
    type PlanInit,
    PRAGUE_MIDNIGHT_RESET,
    RetryKind,
    StaticDrawdown,
    TradingFirm,
} from '~/lib/prop-calculator/core';
import { planLabel } from '~/lib/prop-calculator/firms/shared';

const ACCOUNT_SIZES = [50_000, 100_000] as const;
const CENTS_PER_DOLLAR = 100;
export const DOLLARS_PER_EURO = 1.0678;
export const EURO_RATE_DATE = '2026-12-23';
const DRAWDOWN_SHARE = 0.1;
const MAX_TOTAL_CAPITAL = 400_000;
const MIN_PAYOUT = dollars(20);
const PAYOUT_INTERVAL_CALENDAR_DAYS = 14;
const TWO_STEP_MIN_TRADING_DAYS = 4;

type FtmoAccountSize = (typeof ACCOUNT_SIZES)[number];

const EURO_FEES: Readonly<
    Record<FtmoVariant, Readonly<Record<FtmoAccountSize, number>>>
> = {
    [FtmoVariant.OneStep]: { 50_000: 319, 100_000: 499 },
    [FtmoVariant.TwoStep]: { 50_000: 345, 100_000: 540 },
};

export class Ftmo extends TradingFirm {
    readonly displayName = 'FTMO';
    readonly id = FirmId.Ftmo;
    readonly plans = Object.values(FtmoVariant).flatMap((variant) =>
        ACCOUNT_SIZES.map((accountSize) =>
            this.buildPlan(buildFtmoPlan(variant, accountSize)),
        ),
    );
    readonly website = 'https://ftmo.com/en/';
}

function buildFtmoPlan(
    variant: FtmoVariant,
    accountSize: FtmoAccountSize,
): PlanInit {
    const fee = dollars(
        Math.round(
            EURO_FEES[variant][accountSize] *
                DOLLARS_PER_EURO *
                CENTS_PER_DOLLAR,
        ) / CENTS_PER_DOLLAR,
    );
    const none = dollars(0);
    const common = {
        accountSize: dollars(accountSize),
        evalDailyLossLimitBreach: DailyLossLimitBreachEffect.Terminate,
        fees: {
            activation: none,
            monthlySubscription: none,
            oneTimeEval: fee,
            reset: fee,
            retry: RetryKind.Rebuy,
        },
        fundedDailyLossLimitBreach: DailyLossLimitBreachEffect.Terminate,
        holdsOvernight: true,
        id: { accountSize, firm: FirmId.Ftmo, variant },
        isSizedInContracts: false,
        maxFundedAccounts: MAX_TOTAL_CAPITAL / accountSize,
        minDaysAfterPassForPayout: PAYOUT_INTERVAL_CALENDAR_DAYS,
        minPayoutRequest: MIN_PAYOUT,
        payoutDayGateBasis:
            PayoutDayGateBasis.CalendarDaysSinceFirstTradeOfCycle,
        profitTarget: dollars(accountSize * 0.1),
        sessionReset: PRAGUE_MIDNIGHT_RESET,
    } as const;
    const drawdown = dollars(accountSize * DRAWDOWN_SHARE);
    switch (variant) {
        case FtmoVariant.OneStep: {
            const dailyLossLimit = dailyLossLimitOf(accountSize, 0.03);
            return {
                ...common,
                consistency: new ConsistencyRule(
                    ConsistencyScope.Both,
                    fraction(0.5),
                ),
                drawdown: new EodTrailingDrawdown({ amount: drawdown }),
                evalDailyLossLimit: dailyLossLimit,
                fundedDailyLossLimit: dailyLossLimit,
                label: planLabel(accountSize, 'FTMO 1-Step'),
                minTradingDays: 0,
                payoutFloorEffect: PayoutFloorEffect.RestartTrail,
                payoutTiers: [
                    { thresholdProfit: none, traderShare: fraction(0.9) },
                ],
            };
        }
        case FtmoVariant.TwoStep: {
            const dailyLossLimit = dailyLossLimitOf(accountSize, 0.05);
            return {
                ...common,
                consistency: null,
                drawdown: new StaticDrawdown({ amount: drawdown }),
                evalDailyLossLimit: dailyLossLimit,
                feeRefundWithFirstPayout: fee,
                fundedDailyLossLimit: dailyLossLimit,
                label: planLabel(accountSize, 'FTMO 2-Step'),
                laterEvalTargets: [dollars(accountSize * 0.05)],
                minTradingDays: TWO_STEP_MIN_TRADING_DAYS,
                payoutTiers: [
                    { thresholdProfit: none, traderShare: fraction(0.8) },
                ],
            };
        }
    }
}

function dailyLossLimitOf(
    accountSize: FtmoAccountSize,
    share: number,
): DailyLossLimitConfig {
    return {
        amount: dollars(accountSize * share),
        kind: DailyLossLimitKind.Flat,
    };
}
