export enum DocumentedPolicyTimelineGap {
    CumulativePayoutTrigger = 'cumulative-payout-trigger',
    FundedRrDiffersFromStrategyRr = 'funded-rr-differs-from-strategy-rr',
    IntradayPathStepsPerR = 'intraday-path-steps-per-r',
    LiveAccountMoney = 'live-account-money',
    RebuyLagDays = 'rebuy-lag-days',
}

export const DOCUMENTED_POLICY_TIMELINE_GAPS: readonly DocumentedPolicyTimelineGap[] =
    Object.values(DocumentedPolicyTimelineGap);
