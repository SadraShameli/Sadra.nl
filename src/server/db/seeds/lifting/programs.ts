import { sql } from 'drizzle-orm';

import type { Seed } from '~/cli/base/seed-group';

import { OFFICIAL_PROGRAMS } from '~/lib/lifting/programs/official';
import { db } from '~/server/db';
import { liftingProgram } from '~/server/db/schemas/lifting';

export const programsSeed: Seed = {
    isForLive: true,
    name: 'lifting:programs',

    async run(): Promise<void> {
        for (const program of OFFICIAL_PROGRAMS) {
            await db
                .insert(liftingProgram)
                .values({
                    category: program.category,
                    daysPerWeek: program.daysPerWeek,
                    description: program.description,
                    isOfficial: true,
                    isPublic: true,
                    lengthWeeks: program.lengthWeeks,
                    name: program.name,
                    ownerId: null,
                    schedule: program.schedule,
                    slug: program.slug,
                })
                .onConflictDoUpdate({
                    set: {
                        description: program.description,
                        name: program.name,
                        schedule: program.schedule,
                    },
                    target: liftingProgram.slug,
                    targetWhere: sql`${liftingProgram.ownerId} IS NULL`,
                });
        }
    },
};
