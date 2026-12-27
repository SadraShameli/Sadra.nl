import { stat } from 'node:fs/promises';

import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

const FOLDER_IN_DATABASE = '/var/lib/postgresql';
const NANOSECONDS = 1_000_000_000n;

export async function assertRunsOnVolume(
    database: NodePgDatabase,
    folder: string,
): Promise<void> {
    const [{ ctimeNs }, { rows }] = await Promise.all([
        stat(folder, { bigint: true }),
        database.execute(
            sql`select extract(epoch from change)::bigint::text as "changedAt" from pg_stat_file(${FOLDER_IN_DATABASE}::text)`,
        ),
    ]);
    if (rows[0]?.changedAt === String(ctimeNs / NANOSECONDS)) return;
    throw new Error(
        'The running database is not on the volume of this release. See "Moving the live server" in README.md.',
    );
}
