import { seedGroup } from '~/cli/base/seed-group';

const group = seedGroup({
    close: async () => {
        const { endDb } = await import('~/server/db');
        await endDb();
    },
    databaseUrl: () => {
        const url = process.env.DATABASE_URL ?? '';
        if (!URL.canParse(url)) {
            throw new Error('DATABASE_URL is missing or is not an address.');
        }
        return url;
    },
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
