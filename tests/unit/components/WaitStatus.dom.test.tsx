import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LoadingStatus } from '~/components/LoadingStatus';
import { WaitStatus } from '~/components/WaitStatus';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.useFakeTimers();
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
    vi.useRealTimers();
});

function show(...parts: readonly string[]): void {
    act(() => {
        root.render(
            <>
                <WaitStatus />
                {parts.map((part) => (
                    <LoadingStatus key={part}>{part}</LoadingStatus>
                ))}
            </>,
        );
    });
}

function status(): Element {
    const found = container.querySelectorAll('[role="status"]');
    expect(found).toHaveLength(1);
    const [only] = found;
    if (only === undefined) throw new Error('no status');
    return only;
}

function wait(milliseconds: number): void {
    act(() => {
        vi.advanceTimersByTime(milliseconds);
    });
}

it('speaks once for all parts, and only when it takes long', () => {
    show();
    const voice = status();
    expect(voice.getAttribute('aria-live')).toBe('polite');
    show('Loading accounts', 'Loading figures');
    wait(699);
    expect(voice.textContent).toBe('');
    wait(1);
    expect(voice.textContent).toBe('Loading accounts');
    expect(status()).toBe(voice);
});

it('says nothing new while anything waits, and is empty after that', () => {
    show('Loading accounts', 'Loading figures');
    wait(700);
    show('Loading figures');
    wait(700);
    expect(status().textContent).toBe('Loading accounts');
    show();
    expect(status().textContent).toBe('');
});

it('is silent when a part was ready in time', () => {
    show('Loading accounts');
    wait(600);
    show();
    wait(700);
    expect(status().textContent).toBe('');
});
