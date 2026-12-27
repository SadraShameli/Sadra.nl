import type pg from 'pg';

import { drizzle } from 'drizzle-orm/node-postgres';

import { emailGroup } from '~/cli/base/email-group';
import { maintenanceClient } from '~/server/db/maintenanceClient';
import { mailList } from '~/server/email/mail-list';

let client: null | pg.Client = null;

const group = emailGroup({
    close: async () => {
        await client?.end();
    },
    open: async () => {
        client = maintenanceClient(process.env.DATABASE_URL);
        await client.connect();
        return mailList(drizzle(client));
    },
});

export default group;
