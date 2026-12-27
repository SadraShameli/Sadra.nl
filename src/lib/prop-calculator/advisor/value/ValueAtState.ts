import type { Plan } from '~/lib/prop-calculator/core';

import { liveTransferAssumptionOf } from '~/lib/prop-calculator/advisor/Assumption';
import {
    type DocumentedPolicySpec,
    pricedCumulativeTriggerAssumptionOf,
    toSimInputs,
} from '~/lib/prop-calculator/advisor/policy';
import {
    type ReconstructedAccount,
    ReconstructedLiveKind,
} from '~/lib/prop-calculator/advisor/ReconstructedAccount';
import {
    type FreshRun,
    freshRunOf,
    type FromStateSimInputs,
    simulateFromState,
} from '~/lib/prop-calculator/simulator';

import { startStateOf } from './StartState';
import {
    notModeled,
    type ValueOutcome,
    valueResult,
    ValueUnavailableReason,
} from './ValueEstimate';

const FRESH_RUNS = new WeakMap<DocumentedPolicySpec, WeakMap<Plan, FreshRun>>();

export function valueAtState(
    account: ReconstructedAccount,
    spec: DocumentedPolicySpec,
): ValueOutcome {
    if (account.kind === ReconstructedLiveKind.Live) {
        return notModeled(ValueUnavailableReason.LiveNotModeled);
    }
    const base = toSimInputs(account.plan, spec);
    const inputs: FromStateSimInputs = {
        ...base,
        start: startStateOf(base.plan, account),
    };
    const out = simulateFromState({
        ...inputs,
        freshRun: freshRunFor(spec, account.plan, inputs),
    });
    const cumulativePayoutTrigger = pricedCumulativeTriggerAssumptionOf(base);
    return {
        ...valueResult(
            {
                creditFree: out.estimates.fromStateExpectedRealizedCash,
                creditInclusive: out.estimates.fromStateExpectedCash,
            },
            spec.run.seed,
            spec.run.trials,
            liveTransferAssumptionOf(base, out.liveTransferProbability),
        ),
        sharedError: out.fromStateSharedError,
        ...(cumulativePayoutTrigger !== undefined && {
            cumulativePayoutTrigger,
        }),
    };
}

function freshRunFor(
    spec: DocumentedPolicySpec,
    plan: Plan,
    inputs: FromStateSimInputs,
): FreshRun {
    const runs = FRESH_RUNS.get(spec) ?? new WeakMap<Plan, FreshRun>();
    FRESH_RUNS.set(spec, runs);
    const run = runs.get(plan) ?? freshRunOf(inputs);
    runs.set(plan, run);
    return run;
}
