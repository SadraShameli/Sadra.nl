import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { addHours, subDays } from 'date-fns';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { z } from 'zod';

import { EUR_CODE } from '~/lib/accounting/core/currency';
import { isoDateSchema } from '~/lib/accounting/core/date';
import { LedgerId } from '~/lib/accounting/core/ids';
import { CredentialKind } from '~/lib/accounting/credentials/registry';
import {
    accountingCredential,
    accountingRun,
} from '~/server/db/schemas/accounting';
import {
    liftingExercise,
    liftingSet,
    liftingWorkout,
    liftingWorkoutExercise,
} from '~/server/db/schemas/lifting';

import { makeDatabase } from '../../stubs/ownDatabase';
import { addAccount, PROBE_ACCOUNT, ROOT_ACCOUNT } from './accounts';
import {
    DATABASE_SERVER,
    SITE_DATABASE_NAME,
    SITE_DATABASE_URL,
} from './testSites';

const COMMAND_WITHIN_MS = 120_000;
const failureSchema = z.object({ stderr: z.string(), stdout: z.string() });
const MAKE_TABLES = 'db:push --force';
const RUN_SEEDS = 'cli seed run iot lifting';
const ADD_PROP_ACCOUNT = `cli prop accounts add --firm topstep --variant no-fee-standard --fee none --label Invented --user-email ${ROOT_ACCOUNT.email}`;

const run = promisify(execFile);

export default async function makeSiteDatabase(): Promise<() => Promise<void>> {
    if (DATABASE_SERVER === '') {
        throw new Error(
            'The browser tests need E2E_DATABASE_URL: the owner of a PostgreSQL server on this computer, where every run makes a database of its own and removes it.',
        );
    }
    const { drop } = await makeDatabase(DATABASE_SERVER, SITE_DATABASE_NAME);
    try {
        await fillDatabase();
    } catch (error) {
        await drop();
        throw error;
    }
    return drop;
}

async function addImport(database: NodePgDatabase): Promise<void> {
    await database.insert(accountingCredential).values({
        kind: CredentialKind.Rise,
        label: 'Invented statements',
        userId: ROOT_ACCOUNT.id,
    });
    await database.insert(accountingRun).values({
        bookings: [
            {
                amountEur: 100,
                bank: { id: LedgerId('1'), label: 'Invented bank' },
                counterpartLedger: { id: LedgerId('2'), label: 'Sales' },
                counterpartName: 'Invented customer',
                date: isoDateSchema.parse('2026-01-02'),
                direction: 'IN',
                notes: [],
                sourceCurrency: EUR_CODE,
                taxCode: 'NONE',
                txnId: 'invented-1',
            },
        ],
        startDate: '2026-01-01',
        status: 'planned',
        summary: {
            bookingsCount: 1,
            missingBankCurrencies: [],
            skippedCurrency: 0,
            skippedNoBank: 0,
            totalEur: 100,
            unknownsCount: 0,
        },
        userId: ROOT_ACCOUNT.id,
    });
}

async function addWorkout(database: NodePgDatabase): Promise<void> {
    const startedAt = subDays(new Date(), 2);
    const endedAt = addHours(startedAt, 1);
    const [exercise] = await database
        .select({ exerciseId: liftingExercise.id })
        .from(liftingExercise)
        .limit(1);
    const [workout] = await database
        .insert(liftingWorkout)
        .values({
            endedAt,
            name: 'Invented day',
            startedAt,
            userId: ROOT_ACCOUNT.id,
        })
        .returning({ workoutId: liftingWorkout.id });
    if (exercise === undefined || workout === undefined)
        throw new Error('The seeds made no exercise');
    const [part] = await database
        .insert(liftingWorkoutExercise)
        .values({ ...exercise, ...workout, order: 0 })
        .returning({ workoutExerciseId: liftingWorkoutExercise.id });
    if (part === undefined) throw new Error('The workout has no exercise');
    await database.insert(liftingSet).values({
        ...part,
        completedAt: endedAt,
        order: 0,
        reps: 8,
        type: 'working',
        weightKg: 60,
    });
}

async function command(words: string): Promise<void> {
    try {
        await run('bun', ['run', ...words.split(' ')], {
            env: { ...process.env, DATABASE_URL: SITE_DATABASE_URL },
            timeout: COMMAND_WITHIN_MS,
        });
    } catch (error) {
        const { data } = failureSchema.safeParse(error);
        throw new Error(
            `"bun run ${words}" failed on the test database:\n${data?.stdout ?? ''}${data?.stderr ?? ''}`,
            { cause: error },
        );
    }
}

async function fillDatabase(): Promise<void> {
    await command(MAKE_TABLES);
    await command(RUN_SEEDS);
    const database = drizzle(SITE_DATABASE_URL);
    try {
        await addAccount(database, PROBE_ACCOUNT);
        await addAccount(database, ROOT_ACCOUNT);
        await addImport(database);
        await addWorkout(database);
    } finally {
        await database.$client.end();
    }
    await command(ADD_PROP_ACCOUNT);
}
