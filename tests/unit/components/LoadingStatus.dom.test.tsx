import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LoadingStatus } from '~/components/LoadingStatus';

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

function show(isWaiting: boolean): Element | null {
    act(() => {
        root.render(
            <LoadingStatus isWaiting={isWaiting}>Loading</LoadingStatus>,
        );
    });
    return container.querySelector('[role="status"]');
}

function wait(milliseconds: number): void {
    act(() => {
        vi.advanceTimersByTime(milliseconds);
    });
}

it('fills an empty status that is there already, only when it takes long', () => {
    const status = show(true);
    wait(699);
    expect(status?.textContent).toBe('');
    wait(1);
    expect(status?.textContent).toBe('Loading');
    expect(container.querySelector('[role="status"]')).toBe(status);
});

it('is silent again when the wait is over', () => {
    const status = show(true);
    wait(700);
    show(false);
    expect(status?.textContent).toBe('');
    wait(700);
    expect(status?.textContent).toBe('');
});
