import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hasSilencedVoice } from '~tests/unit/app/prop-calculator/computingIndicator';

import { PendingOverviewRows } from '~/app/[locale]/(dashboard)/profile/_components/overview/OverviewRows';
import {
    FiguresRunProvider,
    FiguresState,
} from '~/app/[locale]/(dashboard)/profile/prop-calculator/accounts/_components/overview/FiguresState';
import { ChartSkeleton } from '~/components/ChartSkeleton';
import { NearViewport } from '~/components/NearViewport';
import { StatusRow, StatusTone } from '~/components/StatusRow';
import { ToolPanel } from '~/components/ToolPanel';
import { ChartPlaceholderFrame } from '~/components/ui/chart/chart-frame';
import { DataTable } from '~/components/ui/data-table';
import { Spinner } from '~/components/ui/spinner';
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

function render(node: ReactNode): void {
    act(() => {
        root.render(node);
    });
}

function said(): string[] {
    return waits.get().map((wait) => wait.said);
}

function tableOf(isLoading: boolean): ReactNode {
    return (
        <DataTable
            columns={[{ accessorKey: 'name', header: 'Name' }]}
            data={[{ name: 'One' }]}
            isLoading={isLoading}
        />
    );
}

describe('a part that waits', () => {
    it.each([
        { name: 'a chart', part: <ChartSkeleton />, words: 'Loading' },
        {
            name: 'the frame of a chart',
            part: <ChartPlaceholderFrame>plot</ChartPlaceholderFrame>,
            words: 'Loading',
        },
        { name: 'a table', part: tableOf(true), words: 'Loading' },
        {
            name: 'a panel that calculates',
            part: (
                <ToolPanel isComputing title="Best risk">
                    <StatusRow title="No edge" tone={StatusTone.Warn} />
                </ToolPanel>
            ),
            words: 'Computing',
        },
    ])('is busy and has no voice of its own: $name', ({ part, words }) => {
        render(part);
        expect(said()).toEqual([words]);
        expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
        expect(hasSilencedVoice(container)).toBe(false);
        render(null);
        expect(said()).toEqual([]);
    });

    it('is told each time a table loads anew', () => {
        render(tableOf(false));
        expect(said()).toEqual([]);
        render(tableOf(true));
        expect(said()).toEqual(['Loading']);
        render(tableOf(false));
        expect(said()).toEqual([]);
    });

    it('is not told by a chart that only waits to be scrolled to', () => {
        const observers: IntersectionObserverCallback[] = [];
        vi.stubGlobal(
            'IntersectionObserver',
            class {
                constructor(callback: IntersectionObserverCallback) {
                    observers.push(callback);
                }
                disconnect = vi.fn();
                observe = vi.fn();
                unobserve = vi.fn();
            },
        );
        render(
            <NearViewport fallback={<ChartSkeleton />}>
                <ChartSkeleton />
            </NearViewport>,
        );
        expect(said()).toEqual([]);
        act(() => {
            window.dispatchEvent(new Event('beforeprint'));
        });
        expect(said()).toEqual(['Loading']);
    });

    it('is told by a spinner that stands alone, not by one beside its words', () => {
        render(<Spinner />);
        expect(said()).toEqual(['Loading']);
        expect(container.querySelector('svg')?.getAttribute('role')).toBe(
            'img',
        );
        render(<Spinner aria-hidden />);
        expect(said()).toEqual([]);
    });
});

describe('a shape that stands in', () => {
    it('says so for a row with a message, and is no status before there is one', () => {
        render(<StatusRow isPending title="" tone={StatusTone.Neutral} />);
        const row = container.querySelector('.app-status-row');
        expect(row?.getAttribute('aria-busy')).toBe('true');
        expect(row?.getAttribute('role')).toBeNull();
        render(<StatusRow title="Room left" tone={StatusTone.Neutral} />);
        expect(row?.getAttribute('aria-busy')).toBeNull();
        expect(row?.getAttribute('role')).toBe('status');
    });

    it('says so for a list', () => {
        render(<PendingOverviewRows count={2} />);
        expect(container.firstElementChild?.getAttribute('aria-busy')).toBe(
            'true',
        );
    });
});

describe('the figures of the accounts', () => {
    function figures(isRunning: boolean, hasFailed = false): ReactNode {
        return (
            <FiguresRunProvider state={{ hasFailed, isRunning, last: null }}>
                <FiguresState />
                <FiguresState />
            </FiguresRunProvider>
        );
    }

    it('have one status for all panels, which speaks once a calculation is done', () => {
        render(figures(false));
        const [voice, ...others] =
            container.querySelectorAll('[role="status"]');
        expect(others).toEqual([]);
        expect(voice?.textContent).toBe('');
        render(figures(true));
        expect(new Set(said())).toEqual(
            new Set(['Being calculated, a few minutes.']),
        );
        expect(voice?.textContent).toBe('');
        render(figures(false));
        expect(said()).toEqual([]);
        expect(voice?.textContent).toBe(
            'From your latest balances and rulebook.',
        );
    });

    it('are not called ready when the calculation has failed', () => {
        render(figures(true));
        render(figures(false, true));
        expect(container.textContent).toBe('');
    });
});
