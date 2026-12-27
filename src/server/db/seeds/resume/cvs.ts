import type { Seed } from '~/cli/base/seed-group';

import { db, resumeCv } from '~/server/db';
import { loadResumeSeedDocuments } from '~/server/db/seeds/resume/ResumeSeedDocuments';
import { seedForRootOwners } from '~/server/db/seeds/resume/rootOwners';

export const cvsSeed: Seed = {
    isForLive: true,
    name: 'resume:cvs',

    async run(): Promise<void> {
        const documents = await loadResumeSeedDocuments();
        if (documents === null) return;
        await seedForRootOwners(
            resumeCv,
            documents.cvs,
            async (cv, translationGroupId, userId) => {
                await db
                    .insert(resumeCv)
                    .values({ ...cv, translationGroupId, userId });
            },
        );
    },
};
