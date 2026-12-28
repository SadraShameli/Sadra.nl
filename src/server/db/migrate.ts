import { drizzle } from 'drizzle-orm/node-postgres';

import { assertRunsOnVolume } from './databaseVolume';
import { maintenanceClient } from './maintenanceClient';
import { applyMigrations, failureText, namesOf } from './migrations';
import { grantSiteRole, SITE_ROLE, siteRolePassword } from './siteRole';

const rawUrl = process.env.DATABASE_URL;
const rawPassword = process.env.SITE_DATABASE_PASSWORD;
const folder = process.env.DATABASE_FOLDER;

try {
    const sitePassword = siteRolePassword(rawPassword);
    const client = maintenanceClient(rawUrl);
    try {
        await client.connect();
        const database = drizzle(client);
        if (folder) await assertRunsOnVolume(database, folder);
        const applied = await applyMigrations(database, 'drizzle');
        console.log(
            applied.length === 0
                ? 'Nothing to apply, the database is up to date.'
                : `Applied: ${namesOf(applied)}`,
        );
        if (sitePassword !== null) {
            await grantSiteRole(database, sitePassword);
            console.log(`The role ${SITE_ROLE} may read and write rows.`);
        }
    } finally {
        await client.end();
    }
} catch (error) {
    console.error(
        'Failed. A migration that fails undoes every pending migration.',
    );
    console.error(failureText(error, rawUrl, rawPassword));
    process.exitCode = 1;
}
