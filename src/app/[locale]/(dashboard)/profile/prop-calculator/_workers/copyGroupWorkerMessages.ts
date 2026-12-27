import type { ToolsText } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/ToolsText';
import type {
    CopyGroupSimulationOutputs,
    CopyGroupSimulationRejection,
    SimStart,
} from '~/lib/prop-calculator/simulator';

import {
    findFirm,
    type FirmId,
    type Plan,
    type PlanOptIns,
    withPlanOptIns,
} from '~/lib/prop-calculator';
import {
    type DocumentedPolicySpec,
    verifiedCumulativeTriggerOf,
} from '~/lib/prop-calculator/advisor';
import { stableJson } from '~/lib/stableJson';

export enum CopyGroupWorkerOutcomeKind {
    Failed = 'failed',
    Rejected = 'rejected',
    Simulated = 'simulated',
}

export interface CopyGroupWorkerMember {
    readonly firmId: FirmId;
    readonly id: string;
    readonly optIns: PlanOptIns;
    readonly planSerial: string;
    readonly spec: DocumentedPolicySpec;
    readonly start: SimStart;
}

export type CopyGroupWorkerOutcome =
    CopyGroupWorkerFailure | CopyGroupWorkerRejected | CopyGroupWorkerSimulated;

export interface CopyGroupWorkerRequest {
    readonly members: readonly CopyGroupWorkerMember[];
    readonly seed: number;
    readonly trials: number;
}

interface CopyGroupWorkerFailure {
    readonly kind: CopyGroupWorkerOutcomeKind.Failed;
    readonly reason: string;
}

interface CopyGroupWorkerRejected {
    readonly kind: CopyGroupWorkerOutcomeKind.Rejected;
    readonly rejection: CopyGroupSimulationRejection;
}

interface CopyGroupWorkerSimulated {
    readonly kind: CopyGroupWorkerOutcomeKind.Simulated;
    readonly result: CopyGroupSimulationOutputs;
}

export function copyGroupRequestCacheKey(
    request: CopyGroupWorkerRequest,
): string {
    return stableJson(request);
}

export function copyGroupUnpricedTriggerNoteOf(
    { format, t }: ToolsText,
    request: CopyGroupWorkerRequest,
): null | string {
    const triggers = new Set<string>();
    for (const member of request.members) {
        const plan = findMemberPlan(member);
        if (plan === null) continue;
        const trigger = verifiedCumulativeTriggerOf(
            findFirm(member.firmId)?.accountPolicy,
            plan,
        );
        if (trigger === null) continue;
        triggers.add(
            t('copyGroup.triggerSource', {
                amount: format.currency(trigger.amount),
                date: trigger.source.fetchedOn,
                url: trigger.source.url,
            }),
        );
    }
    return triggers.size === 0
        ? null
        : t('copyGroup.confirmedTrigger', {
              note: t('copyGroup.triggerNotPriced'),
              triggers: triggers.values().toArray().join('; '),
          });
}

export function findMemberPlan(member: CopyGroupWorkerMember): null | Plan {
    const resolved = findFirm(member.firmId)?.findPlanBySerial(
        member.planSerial,
    );
    return resolved === undefined || resolved === null
        ? null
        : withPlanOptIns(resolved, member.optIns);
}
