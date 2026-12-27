import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    ExpectedNetStatus,
    type ProjectionCardModel,
} from '~/app/[locale]/(dashboard)/profile/prop-calculator/accounts/_components/overview/overviewModel';
import { ProjectionCard } from '~/app/[locale]/(dashboard)/profile/prop-calculator/accounts/_components/overview/ProjectionCard';
import { waits } from '~/components/waits';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => {
        root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
});

function model(isPending: boolean): ProjectionCardModel {
    return {
        disclosures: [],
        refused: isPending
            ? []
            : [{ key: 'a', plan: 'Alpha 50K', reason: 'No rung is left.' }],
        rows: [
            {
                accounts: '',
                assumptions: null,
                breakEvenMonth: '',
                finalNet: { p10: '', p50: '', p90: '' },
                finalPayoutMedian: '',
                finalSpendMedian: '',
                isPending,
                key: 'a',
                labels: {
                    creditBasis: '',
                    horizon: '',
                    lifetimeCapBasis: '',
                    payoutPolicy: '',
                    retainedCushion: '',
                    startBasis: '',
                    tradesPerDay: '',
                    trials: '',
                },
                notHonoured: [],
                plan: 'Alpha 50K',
                probabilityEverPositive: '',
                probabilityFinalNetNegative: '',
                result: null,
                sortValues: {
                    accounts: null,
                    breakEvenMonth: null,
                    finalNetP10: null,
                    finalNetP50: null,
                    finalNetP90: null,
                    finalPayoutMedian: null,
                    finalSpendMedian: null,
                    probabilityEverPositive: null,
                    probabilityFinalNetNegative: null,
                },
            },
        ],
        status: isPending ? ExpectedNetStatus.Pending : ExpectedNetStatus.Ready,
        statusNote: null,
    };
}

it('waits for the chart of a plan only while it is calculated, not once it is refused', () => {
    act(() => {
        root.render(<ProjectionCard model={model(true)} />);
    });
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(waits.get()).not.toEqual([]);
    act(() => {
        root.render(<ProjectionCard model={model(false)} />);
    });
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
    expect(waits.get()).toEqual([]);
    expect(container.textContent).toContain('No rung is left.');
});
