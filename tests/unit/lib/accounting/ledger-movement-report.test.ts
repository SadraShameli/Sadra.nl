import { expect, it, vi } from 'vitest';

import type { LedgerMovement } from '~/lib/accounting/core/LedgerMovement';
import { readLedgerMovementReport } from '~/lib/accounting/visualization/LedgerMovementReport';

const PERIODS = Array.from({ length: 9 }, (_, index) => ({
    from: `2026-0${String(index + 1)}-01`,
    to: `2026-0${String(index + 1)}-28`,
}));

function pause(): Promise<void> {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}

it('starts the next period as soon as one of four is read', async () => {
    const slow = Promise.withResolvers<LedgerMovement[]>();
    const read = vi.fn(
        ({ dateFrom }: { readonly dateFrom?: string | undefined }) =>
            dateFrom === PERIODS[0]?.from
                ? slow.promise
                : Promise.resolve<LedgerMovement[]>([]),
    );
    const report = readLedgerMovementReport(PERIODS, read);
    expect(read).toHaveBeenCalledTimes(4);
    await vi.waitFor(() => {
        expect(read).toHaveBeenCalledTimes(PERIODS.length);
    });
    slow.resolve([]);
    await expect(report).resolves.toEqual(
        PERIODS.map((period) => ({ ...period, movements: [] })),
    );
});

it('reads nothing more after a failure, and ends what still runs first', async () => {
    const running = Promise.withResolvers<LedgerMovement[]>();
    const read = vi.fn(
        ({ dateFrom }: { readonly dateFrom?: string | undefined }) =>
            dateFrom === PERIODS[1]?.from
                ? Promise.reject(new Error('refused'))
                : running.promise,
    );
    const onFailure = vi.fn();
    const report = readLedgerMovementReport(PERIODS, read).catch(onFailure);
    await pause();
    expect(read).toHaveBeenCalledTimes(4);
    expect(onFailure).not.toHaveBeenCalled();
    running.resolve([]);
    await report;
    expect(onFailure).toHaveBeenCalledWith(new Error('refused'));
    expect(read).toHaveBeenCalledTimes(4);
});

it('stops when the reader leaves', async () => {
    const read = vi.fn(() => Promise.resolve<LedgerMovement[]>([]));
    await expect(
        readLedgerMovementReport(PERIODS, read, AbortSignal.abort()),
    ).rejects.toThrow('aborted');
    expect(read).not.toHaveBeenCalled();
});
