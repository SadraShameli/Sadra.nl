import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { startHousekeeping } from '~/server/housekeeping';

const HOUR_MS = 60 * 60 * 1000;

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

it('clears old counts every hour, also after a failure', async () => {
    const reason = new Error('no connection');
    mocks.clearOldCounts.mockRejectedValueOnce(reason).mockResolvedValue();
    startHousekeeping();
    expect(mocks.clearOldCounts).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);

    expect(mocks.clearOldCounts).toHaveBeenCalledTimes(2);
    expect(mocks.captureError).toHaveBeenCalledExactlyOnceWith(reason, {
        tag: 'housekeeping',
    });
});
