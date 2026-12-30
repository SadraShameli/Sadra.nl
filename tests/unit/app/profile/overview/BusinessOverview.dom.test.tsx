import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { businessRange } from '~/app/[locale]/(dashboard)/profile/_components/overview/BusinessFrame';
import { BusinessOverview } from '~/app/[locale]/(dashboard)/profile/accounting/visualizations/_components/BusinessOverview';
import { LedgerMovementCategory } from '~/lib/accounting/core/LedgerMovement';
import { MutationKind } from '~/lib/accounting/core/MutationKind';
import { CredentialKind } from '~/lib/accounting/credentials/registry';
import { OverviewPeriod } from '~/lib/dashboard';

const state = vi.hoisted(() => ({
    connections: [] as object[],
    ledger: vi.fn(),
    history: vi.fn(),
}));
vi.mock('~/trpc/react', async () => {
    const { trpcDoubleReact } = await import('~tests/stubs/trpcDouble');
    return trpcDoubleReact({
        abortableQueryTransport: {},
        procedures: {
            accounting: {
                credentials: {
                    list: {
                        query: () => ({
                            data: state.connections,
                            isPending: false,
                        }),
                    },
                },
                visualizations: {
                    ledgerMovements: { query: state.ledger },
                    history: { query: state.history },
                },
            },
        },
    });
});
const now = new Date(2026, 11, 30, 12);
const main = {
    id: 'main',
    label: 'Main',
    isActive: true,
    kind: CredentialKind.EBoekhouden,
};
const container = document.createElement('div');
let root: ReturnType<typeof createRoot>;
function render(period = OverviewPeriod.Days28) {
    act(() =>
        root.render(
            <QueryClientProvider client={new QueryClient()}>
                <BusinessOverview now={now} period={period} />
            </QueryClientProvider>,
        ),
    );
    return container.textContent;
}
beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    state.connections = [main];
    document.body.append(container);
    root = createRoot(container);
});
afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});
it('keeps the same two chart cards while loading and separates profit from cash', () => {
    state.ledger.mockReturnValue({ isPending: true });
    render();
    expect(container.querySelectorAll('[data-slot=card]')).toHaveLength(2);
    expect(
        container.querySelector(
            'section > div:first-child [data-slot=skeleton]',
        ),
    ).toBeNull();
    expect(container.textContent).not.toContain('3 to 30 Dec 2026');
    expect(state.ledger.mock.calls[0]?.[0]).toEqual({
        credentialId: 'main',
        grouping: 'week',
        range: { from: '2026-12-03', to: '2026-12-30' },
    });
    state.ledger.mockReturnValue({
        data: [
            {
                from: '2026-12-24',
                to: '2026-12-24',
                movements: [
                    {
                        code: '1',
                        category: LedgerMovementCategory.ProfitLoss,
                        balance: -500,
                    },
                    {
                        code: '2',
                        category: LedgerMovementCategory.ProfitLoss,
                        balance: 120,
                    },
                    {
                        code: '3',
                        category: LedgerMovementCategory.Cash,
                        balance: 45,
                    },
                ],
            },
        ],
    });
    const text = render(OverviewPeriod.Days7);
    expect(text).toContain('Profit and loss€380');
    expect(text).toContain('Change in cash€45');
    expect(container.querySelectorAll('[data-slot=card]')).toHaveLength(2);
    expect(state.history).not.toHaveBeenCalled();
});
it('keeps figures visible without a date beside Business during updates', () => {
    state.ledger.mockReturnValue({
        isPlaceholderData: true,
        data: [
            {
                from: '2026-12-03',
                to: '2026-12-06',
                movements: [
                    {
                        code: '1',
                        category: LedgerMovementCategory.Cash,
                        balance: 45,
                    },
                ],
            },
        ],
    });
    const text = render(OverviewPeriod.Days7);
    expect(text).not.toContain('3 to 6 Dec 2026');
    expect(text).toContain('Updating');
    expect(text).toContain('Change in cash€45');
    expect(text).not.toContain('24 to 30 Dec 2026');
});
it('labels invoice-only amounts separately and excludes records outside the period', () => {
    state.connections = [{ ...main, kind: CredentialKind.Moneybird }];
    state.history.mockReturnValue({
        data: {
            activity: ['2026-11-01', '2026-12-10'].map((date) => ({
                date,
                amount: 90,
                count: 1,
                missingAmount: 0,
                ledgerId: null,
                kind: MutationKind.InvoiceSent,
            })),
        },
    });
    const text = render();
    expect(text).toContain('Sales invoices€90');
    expect(text).not.toContain('Profit and loss');
    expect(state.ledger).not.toHaveBeenCalled();
});
it('does not request financial data without an accounting connection', () => {
    state.connections = [];
    expect(render()).toContain('Connect your accounting software');
    expect(state.ledger).not.toHaveBeenCalled();
    expect(state.history).not.toHaveBeenCalled();
});
it('counts today once in the last 90 days', () => {
    expect(businessRange(OverviewPeriod.Days90, now)).toEqual({
        from: '2026-10-02',
        to: '2026-12-30',
    });
});
