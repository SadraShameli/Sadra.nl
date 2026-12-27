import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useLoadedOnIntent } from '~/components/useLoadedOnIntent';

interface FailureToast {
    readonly action: { readonly onClick: () => void };
}

const toast = vi.hoisted(() => ({
    error: vi.fn<(title: string, options: FailureToast) => void>(),
    info: vi.fn<(title: string) => void>(),
}));

vi.mock('sonner', () => ({ toast }));

function Menu() {
    return <p>Menu</p>;
}

const load = vi.fn<() => Promise<typeof Menu>>();

function MenuButton() {
    const { needPart, Part } = useLoadedOnIntent(load);
    return (
        <button onClick={() => needPart(vi.fn())} type="button">
            {Part === null ? 'Open' : <Part />}
        </button>
    );
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('reportError', vi.fn());
    vi.clearAllMocks();
    load.mockReset().mockRejectedValue(new Error('gone'));
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

async function settle(run: () => void): Promise<void> {
    await act(async () => {
        run();
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

async function failAndTryAgain(): Promise<void> {
    act(() => root.render(<MenuButton />));
    await settle(() => container.querySelector('button')?.click());
    await settle(() => toast.error.mock.calls[0]?.[1].action.onClick());
}

it('loads the page again when the part stays away', async () => {
    const reload = vi.spyOn(window.location, 'reload').mockReturnValue();
    await failAndTryAgain();
    expect(reload).toHaveBeenCalledOnce();
});

it('keeps the page without a connection and fetches the part once it is back', async () => {
    const reload = vi.spyOn(window.location, 'reload').mockReturnValue();
    const connection = vi.spyOn(navigator, 'onLine', 'get');
    connection.mockReturnValue(false);
    await failAndTryAgain();
    expect(reload).not.toHaveBeenCalled();
    expect(toast.info).toHaveBeenCalledExactlyOnceWith(
        'Waiting for a connection…',
    );

    load.mockResolvedValue(Menu);
    connection.mockReturnValue(true);
    await settle(() => window.dispatchEvent(new Event('online')));
    expect(reload).not.toHaveBeenCalled();
    expect(container.textContent).toBe('Menu');
});
