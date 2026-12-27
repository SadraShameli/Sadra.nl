'use client';

import { ArrowUpRight } from 'lucide-react';
import { startTransition, useCallback, useEffect, useRef } from 'react';

import type { DataTableColumn } from '~/components/ui/data-table';
import type {
    Plan,
    PlanOptIns,
    TradingFirm,
} from '~/lib/prop-calculator';

import { RowActionKind, rowActionsColumn } from '~/components/RowActionsMenu';
import { usePathname, useRouter } from '~/lib/i18n/navigation';
import { routes } from '~/lib/site/routes';

import type { ToolsText } from './ToolsText';
import type { EncodeStateOptions } from './urlState';

import {
    useCalculatorActions,
    useCalculatorInputs,
} from './CalculatorProvider';
import { calculatorReducer } from './calculatorReducer';
import { simulatorHref } from './simulatorHref';
import {
    classifyToolLink,
    openInSimulatorActions,
    ToolLinkKind,
} from './toolNavigation';

export type OpenInSimulator = (firm: TradingFirm, plan: Plan) => void;

export function openInSimulatorColumn<Row extends { readonly plan: Plan }>(
    { format, t }: ToolsText,
    open: (row: Row) => void,
): DataTableColumn<Row> {
    return rowActionsColumn<Row>({
        actionsOf: (row) => [
            {
                icon: ArrowUpRight,
                kind: RowActionKind.Select,
                label: t('openInSimulator'),
                onSelect: () => open(row),
            },
        ],
        labelOf: (row) => format.planName(row.plan.label),
    });
}

export function useOpenInSimulator(planOptIns: PlanOptIns): OpenInSimulator {
    const router = useRouter();
    const pathname = usePathname();
    const { applyState } = useCalculatorActions();
    const { encodeOptions, state } = useCalculatorInputs();
    const stateReference = useRef(state);
    const encodeOptionsReference = useRef<EncodeStateOptions>(encodeOptions);

    useEffect(() => {
        stateReference.current = state;
        encodeOptionsReference.current = encodeOptions;
    }, [encodeOptions, state]);

    return useCallback(
        (firm: TradingFirm, plan: Plan) => {
            const target = routes.propCalculator.simulator;
            const next = openInSimulatorActions(firm, plan, planOptIns).reduce(
                calculatorReducer,
                stateReference.current,
            );
            const href = simulatorHref(next, encodeOptionsReference.current);
            if (classifyToolLink(pathname, target) === ToolLinkKind.Boundary) {
                router.push(href);
                return;
            }
            startTransition(() => {
                applyState(next);
                router.push(href);
            });
        },
        [applyState, pathname, planOptIns, router],
    );
}
