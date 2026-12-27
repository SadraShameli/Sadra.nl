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
    KEPT_PASS,
    PayoutFloorEffect,
    PayoutProfitPool,
    PlanAvailability,
    type PlanInit,
    TierBasis,
    TopStepVariant,
    TradingFirm,
} from '~/lib/prop-calculator/core';
import { lockThresholdAt, planLabel } from '~/lib/prop-calculator/firms/shared';

const ACCOUNT_SIZE = 50_000;
const MAX_LOSS_LIMIT = dollars(2000);
const PROFIT_TARGET = dollars(3000);
const MIN_TRADING_DAYS = 2;
const WIRE_PAYOUT_FEE = dollars(30);
const MIN_PAYOUT_PROFIT_PER_CYCLE = dollars(0.01);
const NO_STATED_PAYOUT_BUFFER = dollars(0);

export const TOPSTEP_INACTIVITY_GRACE_DAYS = 30;
export const TOPSTEP_INACTIVITY_CLOSURE_DAYS =
    TOPSTEP_INACTIVITY_GRACE_DAYS + 1;

export const TOPSTEP_PAYOUT_POLICY = {
    dailyPayoutsAfterWinningDays: 30,
    minPayoutRequest: dollars(125),
    minWinningDayProfit: dollars(150),
    requestBalanceShareCap: fraction(0.5),
    traderShare: fraction(0.9),
    winningDaysPerRequest: 5,
} as const;

const COMBINE_CONSISTENCY = fraction(0.55);

const CONTRACT_LIMITS = {
    evalMicros: contracts(50),
    evalMinis: contracts(5),
    fundedMicros: {
        kind: ContractLimitKind.Tiered,
        tierBasis: TierBasis.SessionOpenProfit,
        tiers: [
            { maxContracts: contracts(20), minBalance: dollars(0) },
            { maxContracts: contracts(30), minBalance: dollars(1500) },
            { maxContracts: contracts(50), minBalance: dollars(2000) },
        ],
    },
    fundedMinis: {
        kind: ContractLimitKind.Tiered,
        tierBasis: TierBasis.SessionOpenProfit,
        tiers: [
            { maxContracts: contracts(2), minBalance: dollars(0) },
            { maxContracts: contracts(3), minBalance: dollars(1500) },
            { maxContracts: contracts(5), minBalance: dollars(2000) },
        ],
    },
} as const;

const PRICING_PATHS = [
    {
        activation: 149,
        dllMonthlyDiscount: 0,
        key: 'standard',
        label: 'Standard path',
        monthlySubscription: 49,
        reset: 49,
    },
    {
        activation: 0,
        dllMonthlyDiscount: 10,
        key: 'no-fee',
        label: 'No-fee path',
        monthlySubscription: 95,
        reset: 95,
    },
] as const;

const PAYOUT_PATHS = [
    {
        dllPayoutRequestCap: dollars(4000),
        fundedConsistency: null,
        key: 'standard',
        label: 'Standard XFA',
        minQualifyingDayProfit: TOPSTEP_PAYOUT_POLICY.minWinningDayProfit,
        payoutRequestCap: dollars(2000),
        winningDays: TOPSTEP_PAYOUT_POLICY.winningDaysPerRequest,
    },
    {
        dllPayoutRequestCap: dollars(6000),
        fundedConsistency: 0.4,
        key: 'consistency',
        label: 'Consistency XFA',
        minQualifyingDayProfit: null,
        payoutRequestCap: dollars(3000),
        winningDays: 3,
    },
] as const;

const DLL_AMOUNT = dollars(1000);

type PayoutPath = (typeof PAYOUT_PATHS)[number];
type PricingPath = (typeof PRICING_PATHS)[number];
type TopStepVariantKey =
    | `${PricingPath['key']}-${PayoutPath['key']}-dll`
    | `${PricingPath['key']}-${PayoutPath['key']}`;

const TOPSTEP_VARIANTS: Record<TopStepVariantKey, TopStepVariant> = {
    'no-fee-consistency': TopStepVariant.NoFeeConsistency,
    'no-fee-consistency-dll': TopStepVariant.NoFeeConsistencyDll,
    'no-fee-standard': TopStepVariant.NoFeeStandard,
    'no-fee-standard-dll': TopStepVariant.NoFeeStandardDll,
    'standard-consistency': TopStepVariant.StandardConsistency,
    'standard-consistency-dll': TopStepVariant.StandardConsistencyDll,
    'standard-standard': TopStepVariant.StandardStandard,
    'standard-standard-dll': TopStepVariant.StandardStandardDll,
};

export class TopStep extends TradingFirm {
    readonly displayName = 'Topstep';
    readonly id = FirmId.TopStep;
    readonly plans = [
        ...PRICING_PATHS.flatMap((pricing) =>
            PAYOUT_PATHS.flatMap((payout) =>
                DLL_OPTIONS.map((isDllEnabled) =>
                    this.buildPlan(buildPlan(pricing, payout, isDllEnabled)),
                ),
            ),
        ),
        this.buildPlan(buildProAccountPlan()),
    ];
    readonly website = 'https://topstep.com';
}

const MAX_FUNDED_ACCOUNTS = 5;
const DLL_OPTIONS = [false, true] as const;

const PRO_ACCOUNT_STARTING_BALANCE = dollars(10_000);
const PRO_ACCOUNT_MLL = dollars(2000);
const PRO_ACCOUNT_DLL = dollars(1000);
const PRO_ACCOUNT_PAYOUT_CAP = dollars(2000);

function buildPlan(
    pricing: PricingPath,
    payout: PayoutPath,
    isDllEnabled: boolean,
): PlanInit {
    const discountedMonthlySubscription = isDllEnabled
        ? pricing.monthlySubscription - pricing.dllMonthlyDiscount
        : pricing.monthlySubscription;
    const variantKey: TopStepVariantKey = isDllEnabled
        ? `${pricing.key}-${payout.key}-dll`
        : `${pricing.key}-${payout.key}`;
    return {
        accountSize: dollars(ACCOUNT_SIZE),
        activationWindow: KEPT_PASS,
        consistency: new ConsistencyRule(
            ConsistencyScope.Eval,
            COMBINE_CONSISTENCY,
        ),
        contractLimits: CONTRACT_LIMITS,
        drawdown: new EodTrailingDrawdown({
            amount: MAX_LOSS_LIMIT,
            lock: {
                atProfit: MAX_LOSS_LIMIT,
                lockedThreshold: lockThresholdAt(0),
            },
        }),
        evalDailyLossLimit: isDllEnabled
            ? { amount: DLL_AMOUNT, kind: DailyLossLimitKind.Flat }
            : { kind: DailyLossLimitKind.None },
        evalMaxConsecutiveIdleDays: null,
        fees: {
            activation: dollars(pricing.activation),
            monthlySubscription: dollars(discountedMonthlySubscription),
            oneTimeEval: dollars(0),
            reset: dollars(pricing.reset),
        },
        fundedConsistency: {
            kind: 'set',
            rule:
                payout.fundedConsistency === null
                    ? null
                    : new ConsistencyRule(
                          ConsistencyScope.Funded,
                          fraction(payout.fundedConsistency),
                      ),
        },
        id: {
            accountSize: ACCOUNT_SIZE,
            firm: FirmId.TopStep,
            variant: TOPSTEP_VARIANTS[variantKey],
        },
        label: planLabel(
            ACCOUNT_SIZE,
            `${pricing.label} · ${payout.label}${isDllEnabled ? ' · DLL' : ''}`,
        ),
        maxConsecutiveIdleDays: TOPSTEP_INACTIVITY_CLOSURE_DAYS,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        minDaysAfterPassForPayout: payout.winningDays,
        minPayoutProfit: dollars(0),
        minPayoutProfitPerCycle: MIN_PAYOUT_PROFIT_PER_CYCLE,
        minPayoutRequest: TOPSTEP_PAYOUT_POLICY.minPayoutRequest,
        minQualifyingDayProfit: payout.minQualifyingDayProfit,
        minRetainedCushionOverride: NO_STATED_PAYOUT_BUFFER,
        minTradingDays: MIN_TRADING_DAYS,
        payoutBalanceShareCap: TOPSTEP_PAYOUT_POLICY.requestBalanceShareCap,
        payoutFloorEffect: PayoutFloorEffect.ReleaseFloor,
        payoutMethodFee: WIRE_PAYOUT_FEE,
        payoutProfitPool: PayoutProfitPool.AccountProfitAfterNewProfit,
        payoutRequestCap: isDllEnabled
            ? payout.dllPayoutRequestCap
            : payout.payoutRequestCap,
        payoutTiers: [
            {
                thresholdProfit: dollars(0),
                traderShare: TOPSTEP_PAYOUT_POLICY.traderShare,
            },
        ],
        profitTarget: PROFIT_TARGET,
    };
}

function buildProAccountPlan(): PlanInit {
    return {
        accountSize: PRO_ACCOUNT_STARTING_BALANCE,
        availability: PlanAvailability.CallUpOnly,
        consistency: null,
        contractLimits: CONTRACT_LIMITS,
        drawdown: new EodTrailingDrawdown({
            amount: PRO_ACCOUNT_MLL,
            lock: {
                atProfit: PRO_ACCOUNT_MLL,
                lockedThreshold: lockThresholdAt(0),
            },
        }),
        evalDailyLossLimit: {
            amount: PRO_ACCOUNT_DLL,
            kind: DailyLossLimitKind.Flat,
        },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: dollars(0),
            reset: dollars(0),
        },
        id: {
            accountSize: ACCOUNT_SIZE,
            firm: FirmId.TopStep,
            variant: TopStepVariant.ProAccount,
        },
        isInstantFunded: true,
        label: planLabel(ACCOUNT_SIZE, 'Pro Account'),
        maxFundedAccounts: 1,
        minDaysAfterPassForPayout: TOPSTEP_PAYOUT_POLICY.winningDaysPerRequest,
        minPayoutProfitPerCycle: dollars(0.01),
        minQualifyingDayProfit: TOPSTEP_PAYOUT_POLICY.minWinningDayProfit,
        minRetainedCushionOverride: NO_STATED_PAYOUT_BUFFER,
        minTradingDays: 0,
        payoutRequestCap: PRO_ACCOUNT_PAYOUT_CAP,
        payoutTiers: [
            {
                thresholdProfit: dollars(0),
                traderShare: TOPSTEP_PAYOUT_POLICY.traderShare,
            },
        ],
        profitTarget: dollars(0),
    };
}
