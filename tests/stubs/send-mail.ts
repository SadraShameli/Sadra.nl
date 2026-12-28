import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { sendDueMail } from '~/server/email/mail-sender';

import { RULES, SETTINGS } from './mail-setup';

const { DATABASE_URL = '', LATER_MS, MAIL_URL = '' } = process.env;
const later = Number(LATER_MS ?? 0);
const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 1 });

await sendDueMail({
    db: drizzle(pool),
    now: () => new Date(Date.now() + later),
    rules: RULES,
    settings: { ...SETTINGS, url: MAIL_URL },
    tell: ({ line }) => {
        console.log(line);
    },
});
await pool.end();
