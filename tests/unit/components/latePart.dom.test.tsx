import { act, lazy, Suspense } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { latePart } from '~/components/latePart';

const harness = vi.hoisted(() => ({ ask: vi.fn() }));

vi.mock('~/components/NavigationBlocker', () => ({
    useAskBeforeLeavingSite: () => ({ ask: harness.ask, stay: vi.fn() }),
}));

function Chart({ name }: { readonly name: string }) {
    return <p>{name}</p>;
}

describe('a part that loads late', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        harness.ask.mockReset();
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    async function render(load: () => Promise<typeof Chart>) {
        const LateChart = lazy(latePart(load));
        await act(async () => {
            root.render(
                <Suspense fallback={<span>waiting</span>}>
                    <LateChart name="Payouts" />
                </Suspense>,
            );
            await Promise.resolve();
        });
    }

    async function tryAgain() {
        const button = container.querySelector('button');
        if (button === null) throw new Error('no button to try again');
        await act(async () => {
            button.click();
            await Promise.resolve();
        });
    }

    it('draws the part once its file is here', async () => {
        await render(() => Promise.resolve(Chart));
        expect(container.textContent).toBe('Payouts');
    });

    it('loads the file again after a failure and hands over the same properties', async () => {
        const load = vi
            .fn<() => Promise<typeof Chart>>()
            .mockRejectedValueOnce(new Error('gone'))
            .mockResolvedValueOnce(Chart);
        const report = vi.fn();
        vi.stubGlobal('reportError', report);
        await render(load);
        expect(container.textContent).toContain('Try again');
        expect(report).toHaveBeenCalledExactlyOnceWith(new Error('gone'));
        await tryAgain();
        expect(container.textContent).toBe('Payouts');
        expect(load).toHaveBeenCalledTimes(2);
        expect(harness.ask).not.toHaveBeenCalled();
    });

    it('waits in the place of the part while it tries again', async () => {
        const second = Promise.withResolvers<typeof Chart>();
        const load = vi
            .fn<() => Promise<typeof Chart>>()
            .mockRejectedValueOnce(new Error('gone'))
            .mockReturnValueOnce(second.promise);
        await render(load);
        await tryAgain();
        expect(container.querySelector('span')?.textContent).toBe('waiting');
        await act(async () => {
            second.resolve(Chart);
            await second.promise;
        });
        expect(container.textContent).toContain('Payouts');
    });

    it('asks before it loads the page again when the file stays away', async () => {
        await render(() => Promise.reject(new Error('gone')));
        await tryAgain();
        expect(harness.ask).toHaveBeenCalledOnce();
        expect(container.textContent).toContain('Try again');
    });

    it('does not load the page again without a connection', async () => {
        vi.stubGlobal('navigator', { onLine: false });
        await render(() => Promise.reject(new Error('gone')));
        await tryAgain();
        expect(harness.ask).not.toHaveBeenCalled();
    });
});
