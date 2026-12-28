import { act, useState } from 'react';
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
    const [isOpen, setIsOpen] = useState(false);
    const { needPart, Part } = useLoadedOnIntent(load);
    const open = () => {
        setIsOpen(true);
        needPart(setIsOpen);
    };
    return (
        <button onClick={open} type="button">
            {isOpen && Part !== null ? <Part /> : 'Open'}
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

it('opens the part when it comes at the second try', async () => {
    const reload = vi.spyOn(window.location, 'reload').mockReturnValue();
    load.mockRejectedValueOnce(new Error('gone'))
        .mockRejectedValueOnce(new Error('gone'))
        .mockResolvedValue(Menu);
    await failAndTryAgain();
    expect(container.textContent).toBe('Menu');
    expect(reload).not.toHaveBeenCalled();
});

it('neither opens the part nor loads the page again on another page', async () => {
    const reload = vi.spyOn(window.location, 'reload').mockReturnValue();
    const connection = vi.spyOn(navigator, 'onLine', 'get');
    connection.mockReturnValue(false);
    await failAndTryAgain();
    window.history.replaceState(null, '', '/contact');
    connection.mockReturnValue(true);
    await settle(() => window.dispatchEvent(new Event('online')));
    window.history.replaceState(null, '', '/');
    expect(reload).not.toHaveBeenCalled();
    expect(container.textContent).toBe('Open');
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

it('fetches the part at the second try in a browser that calls itself offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await failAndTryAgain();
    expect(container.textContent).toBe('Open');
    await settle(() => container.querySelector('button')?.click());
    load.mockResolvedValue(Menu);
    await settle(() => toast.error.mock.calls[1]?.[1].action.onClick());
    expect(container.textContent).toBe('Menu');
    expect(toast.info).toHaveBeenCalledOnce();
});
