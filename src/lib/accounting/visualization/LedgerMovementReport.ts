import { z } from 'zod';

import { mapWithConcurrency } from '~/lib/accounting/core/concurrency';
import type { LedgerMovement } from '~/lib/accounting/core/LedgerMovement';
import { ledgerMovementSchema } from '~/lib/accounting/core/LedgerMovement';
import type { MutationDateRange } from '~/lib/accounting/providers/provider';

import {
    type AccountingChartPeriod,
    type AccountingDateRange,
    accountingDateRangeSchema,
} from './AccountingPeriod';

const PERIODS_AT_ONCE = 4;

const periodMovementsSchema = z.object({
    movements: z.array(ledgerMovementSchema),
});
const ledgerMovementPeriodSchema = accountingDateRangeSchema.and(
    periodMovementsSchema,
);
export const ledgerMovementReportSchema = z.array(ledgerMovementPeriodSchema);

export type LabelledLedgerMovementReport = readonly (AccountingChartPeriod &
    LedgerMovementReport[number])[];

export type LedgerMovementReport = z.infer<typeof ledgerMovementReportSchema>;

export function labelLedgerMovements(
    periods: readonly AccountingChartPeriod[],
    report: LedgerMovementReport,
): LabelledLedgerMovementReport {
    const labels = new Map(periods.map(({ from, label }) => [from, label]));
    return report.map((entry) => {
        const label = labels.get(entry.from);
        if (label === undefined) {
            throw new RangeError(
                `No chart period starts on ${entry.from} for these ledger movements`,
            );
        }
        return { ...entry, label };
    });
}

export async function readLedgerMovementReport(
    periods: readonly AccountingDateRange[],
    read: (
        range: Required<MutationDateRange>,
        signal?: AbortSignal,
    ) => Promise<LedgerMovement[]>,
    signal?: AbortSignal,
): Promise<LedgerMovementReport> {
    const failure = new AbortController();
    const stopped =
        signal === undefined
            ? failure.signal
            : AbortSignal.any([signal, failure.signal]);
    const report = await mapWithConcurrency(
        periods,
        PERIODS_AT_ONCE,
        async (period) => {
            try {
                stopped.throwIfAborted();
                const movements = await read(
                    { dateFrom: period.from, dateTo: period.to },
                    stopped,
                );
                return { ...period, movements };
            } catch (error) {
                failure.abort(error);
                return null;
            }
        },
    );
    failure.signal.throwIfAborted();
    return report.filter((entry) => entry !== null);
}
