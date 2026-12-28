import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { keptPart } from '~/components/keptPart';

vi.mock('~/components/NavigationBlocker', () => ({
    useAskBeforeLeavingSite: () => ({ ask: vi.fn(), stay: vi.fn() }),
}));

function Plot() {
    return <p>Plot</p>;
}

it('loads once for all charts and stands at once in the next one', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const load = vi.fn(() => Promise.resolve(Plot));
    const usePlot = keptPart(load);
    function Chart() {
        const { Part: LatePlot } = usePlot();
        return LatePlot === null ? <span>waiting</span> : <LatePlot />;
    }
    const container = document.createElement('div');
    const root = createRoot(container);
    act(() =>
        root.render(
            <>
                <Chart key="first" />
                <Chart key="second" />
            </>,
        ),
    );
    expect(container.textContent).toBe('waitingwaiting');
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.textContent).toBe('PlotPlot');
    act(() => root.render(<Chart key="third" />));
    expect(container.textContent).toBe('Plot');
    expect(load).toHaveBeenCalledOnce();
    act(() => root.unmount());
    vi.unstubAllGlobals();
});

it('asks again for the next chart after a file that stayed away', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('reportError', vi.fn());
    const load = vi
        .fn(() => Promise.resolve(Plot))
        .mockRejectedValueOnce(new Error('gone'));
    const usePlot = keptPart(load);
    function Chart() {
        const { Part: LatePlot } = usePlot();
        return LatePlot === null ? <span>waiting</span> : <LatePlot />;
    }
    const container = document.createElement('div');
    const root = createRoot(container);
    const show = (charts: ReactNode) =>
        act(async () => {
            root.render(charts);
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
    await show(<Chart key="first" />);
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    await show(
        <>
            <Chart key="first" />
            <Chart key="second" />
        </>,
    );
    expect(container.textContent).toBe('PlotPlot');
    act(() => root.unmount());
    vi.unstubAllGlobals();
});
