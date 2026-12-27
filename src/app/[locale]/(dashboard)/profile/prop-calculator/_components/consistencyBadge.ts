import type { Plan } from '~/lib/prop-calculator';
import type { EngineText } from '~/lib/prop-calculator/EngineText';

import { planConsistencyLabels } from '~/lib/prop-calculator/describe';

import type { ToolsText } from './ToolsText';

import { stagedLabel } from './stagedLabel';

export function describeConsistencyBadge(
    { t }: ToolsText,
    engineText: EngineText,
    plan: Plan,
): null | string {
    const { eval: evalLabel, funded: fundedLabel } = planConsistencyLabels(
        engineText,
        plan,
    );
    return stagedLabel({ t }, evalLabel, fundedLabel);
}
