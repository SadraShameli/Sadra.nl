import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { startHousekeeping } from '~/server/housekeeping';

const HALF_AN_HOUR_MS = 30 * 60 * 1000;

const mocks = vi.hoisted(() => ({
    captureError: vi.fn(),
    clearOldCounts: vi.fn<() => Promise<void>>(),
}));

vi.mock('~/lib/observability/logger', () => ({
    captureError: mocks.captureError,
}));
vi.mock('~/lib/observability/requestCounts', () => ({
    clearOldCounts: mocks.clearOldCounts,
}));

beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
});

afterEach(() => {
    vi.useRealTimers();
});

it('clears old counts at the start and every half hour, also after a failure', async () => {
    const reason = new Error('no connection');
    mocks.clearOldCounts.mockRejectedValueOnce(reason).mockResolvedValue();
    startHousekeeping();
    expect(mocks.clearOldCounts).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(2 * HALF_AN_HOUR_MS);

    expect(mocks.clearOldCounts).toHaveBeenCalledTimes(3);
    expect(mocks.captureError).toHaveBeenCalledExactlyOnceWith(reason, {
        tag: 'housekeeping',
    });
});
