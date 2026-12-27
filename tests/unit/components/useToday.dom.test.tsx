import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useLoadedNow, useToday } from '~/components/useToday';
import { localIsoDate } from '~/lib/localDate';

const seen: (Date | undefined)[] = [];

function Probe() {
    seen.push(useToday());
    return null;
}

function LoadedProbe({ loadedAt }: { readonly loadedAt: Date }) {
    seen.push(useLoadedNow(loadedAt));
    return null;
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers({ now: new Date(2026, 11, 24, 23, 57) });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it('moves on to the next day while the page stays open', () => {
    const root = createRoot(document.createElement('div'));
    act(() => root.render(<Probe />));
    const evening = seen.at(-1);
    act(() => {
        vi.advanceTimersByTime(2 * 60_000);
    });
    expect(seen.at(-1)).toBe(evening);
    act(() => {
        vi.advanceTimersByTime(2 * 60_000);
    });
    expect(seen.at(-1) && localIsoDate(seen.at(-1) ?? new Date(0))).toBe(
        '2026-12-25',
    );
    act(() => root.unmount());
});

it('keeps the moment the page was loaded until the next day begins', () => {
    const loadedAt = new Date(2026, 11, 24, 23, 56);
    const root = createRoot(document.createElement('div'));
    act(() => root.render(<LoadedProbe loadedAt={loadedAt} />));
    act(() => {
        vi.advanceTimersByTime(2 * 60_000);
    });
    expect(seen.at(-1)).toBe(loadedAt);
    act(() => {
        vi.advanceTimersByTime(2 * 60_000);
    });
    expect(seen.at(-1)).toEqual(new Date(2026, 11, 25, 23, 59, 59, 999));
    act(() => root.unmount());
});
