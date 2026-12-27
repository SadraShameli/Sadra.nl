import 'server-only';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { cacheLife } from 'next/cache';
import { connection } from 'next/server';

import { readForAll } from '~/server/api/readForAll';
import {
    db,
    liftingExercise,
    liftingExerciseAlias,
    liftingProgram,
} from '~/server/db';
import { retryOnPoolConnectionTimeout } from '~/server/db/retryOnPoolConnectionTimeout';

export type ExerciseRow = typeof liftingExercise.$inferSelect;

export interface OfficialExerciseCatalog {
    readonly aliases: Record<string, string[]>;
    readonly rows: ExerciseRow[];
}

export type ProgramRow = typeof liftingProgram.$inferSelect;

export async function loadOfficialExercise(
    slug: string,
): Promise<ExerciseRow | null> {
    const { rows } = await loadOfficialExercises();
    return rows.find((row) => row.slug === slug) ?? null;
}

export async function loadOfficialExercises(): Promise<OfficialExerciseCatalog> {
    await connection();
    return cachedOfficialExercises();
}

export async function loadOfficialProgram(
    slug: string,
): Promise<null | ProgramRow> {
    const programs = await loadOfficialPrograms();
    return programs.find((program) => program.slug === slug) ?? null;
}

export async function loadOfficialPrograms(): Promise<ProgramRow[]> {
    await connection();
    return cachedOfficialPrograms();
}

async function cachedOfficialExercises(): Promise<OfficialExerciseCatalog> {
    'use cache';
    cacheLife('days');
    const [rows, aliasRows] = await readForAll('lifting.cache', () =>
        retryOnPoolConnectionTimeout(() =>
            Promise.all([
                db
                    .select()
                    .from(liftingExercise)
                    .where(isNull(liftingExercise.ownerId)),
                db
                    .select({
                        alias: liftingExerciseAlias.alias,
                        exerciseId: liftingExerciseAlias.exerciseId,
                    })
                    .from(liftingExerciseAlias)
                    .innerJoin(
                        liftingExercise,
                        eq(liftingExercise.id, liftingExerciseAlias.exerciseId),
                    )
                    .where(isNull(liftingExercise.ownerId)),
            ]),
        ),
    );
    const aliases: Record<string, string[]> = {};
    for (const a of aliasRows) {
        const list = aliases[a.exerciseId] ?? [];
        list.push(a.alias.toLowerCase());
        aliases[a.exerciseId] = list;
    }
    return { aliases, rows };
}

async function cachedOfficialPrograms(): Promise<ProgramRow[]> {
    'use cache';
    cacheLife('days');
    return readForAll('lifting.cache', () =>
        retryOnPoolConnectionTimeout(() =>
            db
                .select()
                .from(liftingProgram)
                .where(
                    and(
                        eq(liftingProgram.isOfficial, true),
                        isNull(liftingProgram.ownerId),
                    ),
                )
                .orderBy(asc(liftingProgram.name)),
        ),
    );
}
