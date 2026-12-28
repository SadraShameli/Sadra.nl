import { seedGroup } from '~/cli/base/seed-group';
import { databaseUrl } from '~/cli/databaseUrl';

const group = seedGroup({
    close: async () => {
        const { endDb } = await import('~/server/db');
        await endDb();
    },
    databaseUrl,
    isLive: async () => {
        const { db } = await import('~/server/db');
        const { hasSiteRole } = await import('~/server/db/siteRole');
        return hasSiteRole(db);
    },
    load: async () => {
        const { SEEDS } = await import('~/server/db/seeds');
        return SEEDS;
    },
});

export default group;
