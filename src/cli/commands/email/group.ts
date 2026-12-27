import type pg from 'pg';

import { drizzle } from 'drizzle-orm/node-postgres';

import { emailGroup } from '~/cli/base/email-group';
import { databaseUrl } from '~/cli/databaseUrl';
import { maintenanceClient } from '~/server/db/maintenanceClient';
import { hasSiteRole } from '~/server/db/siteRole';
import { mailList } from '~/server/email/mail-list';

let client: null | pg.Client = null;

const group = emailGroup({
    close: async () => {
        await client?.end();
    },
    databaseUrl,
    isLive: async () => client === null || hasSiteRole(drizzle(client)),
    open: async () => {
        client = maintenanceClient(databaseUrl());
        await client.connect();
        return mailList(drizzle(client));
    },
});

export default group;
