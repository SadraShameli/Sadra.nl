import {
    ConsistencyRule,
    ConsistencyScope,
    type ContractCount,
    type ContractLimitConfig,
    ContractLimitKind,
    type ContractLimits,
    contracts,
    DailyLossLimitKind,
    dollars,
    type Dollars,
    E8FuturesVariant,
    EodTrailingDrawdown,
    FirmId,
    fraction,
    KEPT_PASS,
    PayoutBuffer,
    PayoutCountTieredPayoutCap,
    PayoutFloorEffect,
    type PlanInit,
    TierBasis,
    TradingFirm,
} from '~/lib/prop-calculator/core';
import { lockThresholdAt, planLabel } from '~/lib/prop-calculator/firms/shared';

const SIZES = [
    {
        accountSize: dollars(50_000),
        marginAllowance: dollars(40_000),
        maxDrawdown: dollars(2000),
        profitTarget: dollars(3000),
    },
] as const;

const MINI_CONTRACT_MARGIN = dollars(10_000);
const MICRO_CONTRACT_MARGIN = dollars(1000);

enum ZeroTier {
    Max = 'max',
    Starter = 'starter',
}

type E8FuturesSize = (typeof SIZES)[number];

const ZERO_ACCOUNT_SIZE = dollars(50_000);
const ZERO_DRAWDOWN = dollars(1500);
const ZERO_PROFIT_TARGET = dollars(3000);
const ZERO_EVAL_MARGIN_ALLOWANCE = dollars(40_000);

const ZERO_FUNDED_MARGIN_TIERS = [
    { marginAllowance: dollars(20_000), minBalance: dollars(0) },
    { marginAllowance: dollars(30_000), minBalance: dollars(750) },
    { marginAllowance: dollars(50_000), minBalance: dollars(1500) },
] as const;

function contractsWithinMargin(
    allowance: Dollars,
    perContract: Dollars,
): ContractCount {
    return contracts(Math.floor(allowance / perContract));
}

function zeroFundedContractLimit(perContract: Dollars): ContractLimitConfig {
    return {
        kind: ContractLimitKind.Tiered,
        tierBasis: TierBasis.SessionOpenProfit,
        tiers: ZERO_FUNDED_MARGIN_TIERS.map((tier) => ({
            maxContracts: contractsWithinMargin(
                tier.marginAllowance,
                perContract,
            ),
            minBalance: tier.minBalance,
        })),
    };
}

const ZERO_CONTRACT_LIMITS: ContractLimits = {
    evalMicros: contractsWithinMargin(
        ZERO_EVAL_MARGIN_ALLOWANCE,
        MICRO_CONTRACT_MARGIN,
    ),
    evalMinis: contractsWithinMargin(
        ZERO_EVAL_MARGIN_ALLOWANCE,
        MINI_CONTRACT_MARGIN,
    ),
    fundedMicros: zeroFundedContractLimit(MICRO_CONTRACT_MARGIN),
    fundedMinis: zeroFundedContractLimit(MINI_CONTRACT_MARGIN),
};

const ZERO_TIER_CONFIG: Record<
    ZeroTier,
    { label: string; payoutRequestCap: Dollars }
> = {
    [ZeroTier.Max]: { label: 'Zero MAX', payoutRequestCap: dollars(3000) },
    [ZeroTier.Starter]: {
        label: 'Zero Starter',
        payoutRequestCap: dollars(1000),
    },
};

const ZERO_PAYOUT_SHARES: Record<
    ZeroTier,
    Record<80 | 100, { listEvalFee: Dollars; variant: E8FuturesVariant }>
> = {
    [ZeroTier.Max]: {
        80: {
            listEvalFee: dollars(328),
            variant: E8FuturesVariant.ZeroMax80,
        },
        100: {
            listEvalFee: dollars(428),
            variant: E8FuturesVariant.ZeroMax100,
        },
    },
    [ZeroTier.Starter]: {
        80: {
            listEvalFee: dollars(178),
            variant: E8FuturesVariant.ZeroStarter80,
        },
        100: {
            listEvalFee: dollars(228),
            variant: E8FuturesVariant.ZeroStarter100,
        },
    },
};

export class E8Futures extends TradingFirm {
    readonly displayName = 'E8 Futures';
    readonly id = FirmId.E8Futures;
    readonly plans = [
        ...SIZES.map((s) => this.buildPlan(buildSignaturePlan(s))),
        ...(
            [
                [ZeroTier.Max, 80],
                [ZeroTier.Max, 100],
                [ZeroTier.Starter, 80],
                [ZeroTier.Starter, 100],
            ] as const
        ).map(([tier, share]) => this.buildPlan(buildZeroPlan(tier, share))),
    ];
    readonly website = 'https://e8futures.com';
}

const MAX_FUNDED_ACCOUNTS = 5;
const MAX_LIFETIME_PAYOUTS = 4;
const ZERO_MAX_FUNDED_ACCOUNTS = 3;

function buildSignaturePlan(size: E8FuturesSize): PlanInit {
    const minis = contractsWithinMargin(
        size.marginAllowance,
        MINI_CONTRACT_MARGIN,
    );
    const micros = contractsWithinMargin(
        size.marginAllowance,
        MICRO_CONTRACT_MARGIN,
    );
    return {
        accountSize: size.accountSize,
        activationWindow: KEPT_PASS,
        consistency: null,
        contractLimits: {
            evalMicros: micros,
            evalMinis: minis,
            fundedMicros: {
                kind: ContractLimitKind.Flat,
                maxContracts: micros,
            },
            fundedMinis: {
                kind: ContractLimitKind.Flat,
                maxContracts: minis,
            },
        },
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
            oneTimeEval: dollars(170),
            reset: dollars(170),
        },
        fundedConsistency: {
            kind: 'set',
            rule: new ConsistencyRule(ConsistencyScope.Funded, fraction(0.35)),
        },
        fundedDailyLossLimit: {
            amount: dollars(1000),
            kind: DailyLossLimitKind.Flat,
        },
        id: {
            accountSize: 50_000,
            firm: FirmId.E8Futures,
            variant: E8FuturesVariant.Signature,
        },
        label: planLabel(size.accountSize, 'Signature'),
        maxConsecutiveIdleDays: 7,
        maxFundedAccounts: MAX_FUNDED_ACCOUNTS,
        maxLifetimePayouts: MAX_LIFETIME_PAYOUTS,
        minDaysAfterPassForPayoutPerCycle: 5,
        minPayoutProfit: dollars(2000),
        minPayoutRequest: dollars(125),
        minQualifyingDayProfit: dollars(150),
        minTradingDays: 0,
        payoutBuffer: new PayoutBuffer(dollars(0)),
        payoutCapOverride: new PayoutCountTieredPayoutCap([
            {
                fromPayoutIndex: 0,
                regime: { balanceShareCap: null, requestCap: dollars(1250) },
            },
            {
                fromPayoutIndex: 2,
                regime: { balanceShareCap: null, requestCap: dollars(2000) },
            },
        ]),
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(0.8) },
        ],
        profitTarget: size.profitTarget,
    };
}

function buildZeroPlan(tier: ZeroTier, share: 80 | 100): PlanInit {
    const tierConfig = ZERO_TIER_CONFIG[tier];
    const shareConfig = ZERO_PAYOUT_SHARES[tier][share];
    return {
        accountSize: ZERO_ACCOUNT_SIZE,
        consistency: new ConsistencyRule(ConsistencyScope.Eval, fraction(0.4)),
        contractLimits: ZERO_CONTRACT_LIMITS,
        drawdown: new EodTrailingDrawdown({ amount: ZERO_DRAWDOWN }),
        evalDailyLossLimit: { kind: DailyLossLimitKind.None },
        fees: {
            activation: dollars(0),
            monthlySubscription: dollars(0),
            oneTimeEval: shareConfig.listEvalFee,
            reset: shareConfig.listEvalFee,
        },
        fundedDailyLossLimit: { kind: DailyLossLimitKind.None },
        fundedDrawdown: new EodTrailingDrawdown({
            amount: ZERO_DRAWDOWN,
            lock: {
                atProfit: ZERO_DRAWDOWN,
                lockedThreshold: lockThresholdAt(0),
            },
        }),
        id: {
            accountSize: 50_000,
            firm: FirmId.E8Futures,
            variant: shareConfig.variant,
        },
        label: planLabel(
            ZERO_ACCOUNT_SIZE,
            `${tierConfig.label} (${share}% payout)`,
        ),
        maxConsecutiveIdleDays: 7,
        maxFundedAccounts: ZERO_MAX_FUNDED_ACCOUNTS,
        maxLifetimePayouts: MAX_LIFETIME_PAYOUTS,
        minDaysAfterPassForPayout: 0,
        minPayoutProfit: dollars(100),
        minPayoutProfitPerCycle: dollars(100),
        minPayoutRequest: dollars(100),
        minTradingDays: 0,
        payoutFloorEffect: PayoutFloorEffect.LockAtPlanFloor,
        payoutRequestCap: tierConfig.payoutRequestCap,
        payoutTiers: [
            { thresholdProfit: dollars(0), traderShare: fraction(share / 100) },
        ],
        profitTarget: ZERO_PROFIT_TARGET,
    };
}
