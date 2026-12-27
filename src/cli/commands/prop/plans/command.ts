import { defineCommand } from 'citty';

import type { FirmId, Plan } from '~/lib/prop-calculator';

import { ui } from '~/cli/base/ui';
import { ENGINE_TEXT, failureText } from '~/cli/commands/prop/engineText';
import {
    planArguments,
    planResolver,
    planVariant,
} from '~/cli/commands/prop/shared';
import {
    describePlanRules,
    formatPlanRuleLine,
} from '~/lib/prop-calculator/describe';
import { firmNotesOf } from '~/lib/prop-calculator/firms';

const command = defineCommand({
    args: {
        ...planArguments,
        variants: {
            default: false,
            description: 'Print only firm and variant, one per line',
            type: 'boolean',
        },
    },
    meta: {
        description:
            'Show the validated rule set for each plan. Filter with --firm and --variant.',
        name: 'plans',
    },
    run(context) {
        try {
            const plans = planResolver.resolveMany(context.args);

            if (context.args.variants) {
                for (const plan of plans) {
                    process.stdout.write(
                        `${plan.id.firm}\t${planVariant(plan)}\n`,
                    );
                }
                return;
            }

            let firm: FirmId | undefined;
            for (const plan of plans) {
                if (firm !== plan.id.firm) {
                    firm = plan.id.firm;
                    ui.heading(firm);
                    for (const note of firmNotesOf(firm)) {
                        ui.warn(note);
                    }
                }
                ui.note(planHeadline(plan));
                for (const line of planRuleLines(plan)) {
                    ui.muted(line);
                }
            }
            ui.muted(`\n${plans.length} plan(s)`);
        } catch (error) {
            ui.fail(failureText(error));
            process.exitCode = 1;
        }
    },
});

export default command;

export function planHeadline(plan: Plan): string {
    const headline = `${plan.label}  --firm ${plan.id.firm} --variant ${planVariant(plan)}`;
    return plan.isPurchasable
        ? headline
        : `${headline}  [${ENGINE_TEXT.t(`core.planAvailability.${plan.availability}`)}]`;
}

export function planRuleLines(plan: Plan): string[] {
    return describePlanRules(ENGINE_TEXT, plan).map(
        (line) => `    ${formatPlanRuleLine(line)}`,
    );
}
