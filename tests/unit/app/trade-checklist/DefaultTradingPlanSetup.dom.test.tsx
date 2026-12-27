import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DefaultTradingPlanSetup } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/DefaultTradingPlanSetup';
import { ActionRefusal, onRefusedLogin } from '~/lib/auth/refusedLogin';

const actions = vi.hoisted(() => ({
    createDefaultTradingPlan: vi.fn(
        (): Promise<unknown> => Promise.resolve(),
    ),
}));

vi.mock('~/lib/trading/actions', () => actions);

interface Mounted {
    readonly container: HTMLDivElement;
    readonly root: Root;
}

const mounted: Mounted[] = [];

function mount(): Mounted {
    const container = document.createElement('div');
    document.body.append(container);
    const entry = { container, root: createRoot(container) };
    mounted.push(entry);
    return entry;
}

describe('DefaultTradingPlanSetup', () => {
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        actions.createDefaultTradingPlan.mockClear();
    });

    afterEach(() => {
        for (const { container, root } of mounted.splice(0)) {
            act(() => root.unmount());
            container.remove();
        }
        vi.unstubAllGlobals();
    });

    it('asks the server for the default plan once, even under strict mode', async () => {
        const { root } = mount();
        await act(async () => {
            root.render(
                <StrictMode>
                    <DefaultTradingPlanSetup>
                        <p>Checklist</p>
                    </DefaultTradingPlanSetup>
                </StrictMode>,
            );
            await Promise.resolve();
        });
        expect(actions.createDefaultTradingPlan).toHaveBeenCalledOnce();
    });

    it('tells the session check that the login ended, without failing', async () => {
        const told = vi.fn();
        const lifetime = new AbortController();
        onRefusedLogin(told, lifetime.signal);
        actions.createDefaultTradingPlan.mockResolvedValueOnce(
            ActionRefusal.LoginEnded,
        );
        const { container, root } = mount();
        await act(async () => {
            root.render(
                <DefaultTradingPlanSetup>
                    <p>Checklist</p>
                </DefaultTradingPlanSetup>,
            );
            await Promise.resolve();
        });
        await vi.waitFor(() => {
            expect(told).toHaveBeenCalledOnce();
        });
        expect(container.textContent).toContain('Checklist');
        lifetime.abort();
    });

    it('keeps the loading screen and only tells that the plan is being set up', () => {
        const { container, root } = mount();
        act(() => {
            root.render(
                <DefaultTradingPlanSetup>
                    <p>Checklist</p>
                </DefaultTradingPlanSetup>,
            );
        });
        expect(container.textContent).toContain('Checklist');
        expect(container.querySelector('[role="status"]')?.classList).toContain(
            'sr-only',
        );
        expect(container.querySelector('[role="status"]')?.textContent).toBe(
            'Adding your first trading plan.',
        );
    });
});
