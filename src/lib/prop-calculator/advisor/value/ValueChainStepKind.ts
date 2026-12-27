export enum ValueChainStepKind {
    EvalStart = 'eval-start',
    FirstPayoutEligible = 'first-payout-eligible',
    FreshFunded = 'fresh-funded',
    PostFirstPayout = 'post-first-payout',
}

export const VALUE_CHAIN_STEP_ORDER: readonly ValueChainStepKind[] = [
    ValueChainStepKind.EvalStart,
    ValueChainStepKind.FreshFunded,
    ValueChainStepKind.FirstPayoutEligible,
    ValueChainStepKind.PostFirstPayout,
];
