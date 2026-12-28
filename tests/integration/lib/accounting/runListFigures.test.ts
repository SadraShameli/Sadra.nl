import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { RunId } from '~/lib/accounting/core/ids';
import type { Booking } from '~/lib/accounting/core/types';
import { CredentialKind } from '~/lib/accounting/credentials/CredentialKind';

const DATABASE_URL = process.env.FIGURES_DATABASE_URL;
const RUNS = 40;
const USER_ID = `figures-${crypto.randomUUID()}`;
const CENTS = [
    0, 0.01, 0.1, 0.29, 0.3, 1.005, 2.675, 19.99, 1234.56, 99_999.99,
];

vi.mock('~/environment', () => ({
    environment: {
        DATABASE_URL: process.env.FIGURES_DATABASE_URL,
        NODE_ENV: 'test',
    },
}));

function bookingAt(run: number, index: number): Booking {
    return {
        amountEur: (CENTS[(run + index) % CENTS.length] ?? 0) + run,
        bank: { id: '1', label: 'Bank' },
        counterpartLedger: { id: '2', label: 'Costs' },
        counterpartName: `Shop ${index}`,
        date: '2026-01-02',
        direction: index % 3 === 0 ? 'IN' : 'OUT',
        notes: [],
        sourceCurrency: 'EUR',
        taxCode: 'NONE',
        txnId: `txn-${run}-${index}`,
    } as unknown as Booking;
}

describe.skipIf(!DATABASE_URL)(
    'the figures of the imports list (needs FIGURES_DATABASE_URL)',
    () => {
        beforeAll(async () => {
            const { accountingRun, db, user } = await import('~/server/db');
            await db.insert(user).values({
                email: `${USER_ID}@example.invalid`,
                emailVerified: true,
                id: USER_ID,
                name: 'Figures',
            });
            await db.insert(accountingRun).values(
                Array.from({ length: RUNS }, (_, run) => ({
                    bookings: Array.from({ length: run * 5 }, (_entry, index) =>
                        bookingAt(run, index),
                    ),
                    outcomes:
                        run % 4 === 0
                            ? {}
                            : {
                                  [`txn-${run}-0`]: {
                                      error: 'x',
                                      status: 'failed' as const,
                                      ...(run % 2 === 0 && {
                                          mayBePosted: true as const,
                                      }),
                                  },
                              },
                    startDate: '2026-01-01',
                    status:
                        run % 3 === 0
                            ? ('planned' as const)
                            : ('failed' as const),
                    summary: {
                        bookingsCount: run * 5,
                        missingBankCurrencies: [],
                        skippedCurrency: 0,
                        skippedNoBank: 0,
                        totalEur: 0,
                        unknownsCount: 0,
                    },
                    userId: USER_ID,
                })),
            );
        });

        afterAll(async () => {
            const { db, endDb, user } = await import('~/server/db');
            await db.delete(user).where(eq(user.id, USER_ID));
            await endDb();
        });

        it('equal the figures of the whole stored bookings', async () => {
            const { accountingRun, db } = await import('~/server/db');
            const { accountingRunRepo } =
                await import('~/lib/accounting/runs/repo');
            const { bookingTotals, totalsOfCents } =
                await import('~/lib/accounting/core/bookingTotals');
            const { UserId } = await import('~/lib/accounting/core/ids');
            const stored = await db
                .select()
                .from(accountingRun)
                .where(eq(accountingRun.userId, USER_ID));
            const listed = await accountingRunRepo.list(UserId(USER_ID), {
                limit: RUNS,
            });
            expect(listed).toHaveLength(RUNS);
            const expected = new Map(
                stored.map((run) => [
                    run.id,
                    {
                        count: run.bookings.length,
                        hasUncertainBooking: Object.values(run.outcomes).some(
                            ({ mayBePosted }) => mayBePosted === true,
                        ),
                        totals: bookingTotals(run.bookings),
                    },
                ]),
            );
            for (const { booked, hasUncertainBooking, id } of listed) {
                expect({
                    count: booked.count,
                    hasUncertainBooking,
                    totals: totalsOfCents(booked),
                }).toStrictEqual(expected.get(String(id)));
            }
        });

        it('names only the bookings that an earlier import of the same books posted', async () => {
            const { accountingCredential, accountingRun, db } =
                await import('~/server/db');
            const { accountingRunRepo } =
                await import('~/lib/accounting/runs/repo');
            const { UserId } = await import('~/lib/accounting/core/ids');
            const connections = await db
                .insert(accountingCredential)
                .values(
                    ['Books', 'Other books'].map((label) => ({
                        kind: CredentialKind.EBoekhouden,
                        label,
                        userId: USER_ID,
                    })),
                )
                .returning({ id: accountingCredential.id });
            const [books, otherBooks] = connections.map(({ id }) => id);
            const importOf = (
                accountingCredentialId: string | undefined,
                day: string,
                outcome: 'failed' | 'posted',
            ) => ({
                accountingCredentialId,
                bookings: [0, 1].map((index) => bookingAt(1, index)),
                createdAt: new Date(day),
                outcomes: { 'txn-1-0': { status: outcome } },
                startDate: '2026-01-01',
                status: 'partial' as const,
                summary: {
                    bookingsCount: 2,
                    missingBankCurrencies: [],
                    skippedCurrency: 0,
                    skippedNoBank: 0,
                    totalEur: 0,
                    unknownsCount: 0,
                },
                userId: USER_ID,
            });
            const stored = await db
                .insert(accountingRun)
                .values([
                    importOf(books, '2025-01-01', 'failed'),
                    importOf(otherBooks, '2025-01-02', 'posted'),
                    importOf(books, '2025-01-03', 'posted'),
                    importOf(books, '2025-01-04', 'posted'),
                    importOf(books, '2025-01-05', 'failed'),
                    importOf(books, '2025-01-06', 'posted'),
                ])
                .returning({ id: accountingRun.id });
            const run = await accountingRunRepo.get(
                RunId(stored[4]?.id ?? ''),
                UserId(USER_ID),
            );
            if (run === null) throw new Error('no import');
            expect(await accountingRunRepo.postedBefore(run)).toEqual(
                ['2025-01-03', '2025-01-04'].map((day) => ({
                    importedAt: new Date(day),
                    ledger: 'Costs',
                    txnId: 'txn-1-0',
                })),
            );
        });
    },
);
