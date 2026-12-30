import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dialogButton } from '~tests/unit/components/formDialog';

import type { RuleView } from '~/app/[locale]/(dashboard)/profile/accounting/_components/RuleFormDialog';
import { RuleOrderDialog } from '~/app/[locale]/(dashboard)/profile/accounting/_components/RuleOrderDialog';
import { Dialog } from '~/components/ui/dialog';
import type * as SortableModule from '~/components/ui/sortable';
import { LedgerId } from '~/lib/accounting/core/ids';

const harness = vi.hoisted(() => ({
    move: undefined as ((rules: unknown[]) => void) | undefined,
}));

vi.mock('~/components/ui/sortable', async () => {
    const real = await vi.importActual<typeof SortableModule>(
        '~/components/ui/sortable',
    );
    return {
        ...real,
        Sortable: (properties: Parameters<typeof real.Sortable>[0]) => {
            harness.move = properties.onValueChange;
            return <real.Sortable {...properties} />;
        },
    };
});

function rule(id: string, sortOrder: number): RuleView {
    return {
        currency: null,
        dateFrom: null,
        dateTo: null,
        direction: 'OUT',
        display: id,
        id,
        ledger: { id: LedgerId('1'), label: 'Office' },
        match: id,
        matchType: 'contains',
        maxAmount: null,
        minAmount: null,
        patternProblem: null,
        sortOrder,
        taxCode: 'GEEN',
    };
}

describe('the order of the booking rules', () => {
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        const container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    it('saves every rule in the order it was dragged into and closes at once', () => {
        const onClose = vi.fn();
        const onSave = vi.fn();
        const rules = [
            { ...rule('amazon', 0), display: 'Books' },
            { ...rule('bol', 1), match: 'amazon', display: 'Retail' },
            rule('coolblue', 2),
        ];
        act(() => {
            root.render(
                <Dialog open>
                    <RuleOrderDialog
                        onClose={onClose}
                        onSave={onSave}
                        rules={rules}
                    />
                </Dialog>,
            );
        });
        expect(dialogButton('Save').disabled).toBe(true);
        const first = document.querySelector('ol li');
        const handle = first?.querySelector(
            '[data-slot="sortable-item-handle"]',
        );
        expect(handle?.textContent).toBe('1amazonBooks');
        expect(handle?.getAttribute('aria-label')).toBe(
            'Move rule 1: amazon to Books',
        );
        expect(
            document
                .querySelector('ol li:nth-child(2) button')
                ?.getAttribute('aria-label'),
        ).toBe('Move rule 2: amazon to Retail');
        act(() => harness.move?.([rules[2], rules[0], rules[1]]));
        act(() => dialogButton('Save').click());
        expect(onSave).toHaveBeenCalledExactlyOnceWith([
            'coolblue',
            'amazon',
            'bol',
        ]);
        expect(onClose).toHaveBeenCalledOnce();
    });
});
