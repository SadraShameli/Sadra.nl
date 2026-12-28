import { act } from 'react';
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
        const LatePlot = usePlot();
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
