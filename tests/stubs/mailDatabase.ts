import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { isLocalDatabase } from '~/server/db/DatabaseConnection';

const MIGRATION = 'drizzle/0032_mail_outbox.sql';
const OWNER_URL = process.env.SITE_ROLE_DATABASE_URL ?? '';

export type MailDatabase = Awaited<ReturnType<typeof startMailDatabase>>;

export const hasMailDatabase = OWNER_URL !== '';

if (!hasMailDatabase) {
    process.stderr.write(
        'SKIPPED: the tests of kept mail need SITE_ROLE_DATABASE_URL, a local server.\n',
    );
}

export async function startMailDatabase() {
    if (!isLocalDatabase(OWNER_URL)) {
        throw new Error('SITE_ROLE_DATABASE_URL is not local');
    }
    const name = `mail_${randomBytes(8).toString('hex')}`;
    const server = new pg.Client({ connectionString: OWNER_URL });
    await server.connect();
    await server.query(`create database ${name}`);
    const address = new URL(OWNER_URL);
    address.pathname = `/${name}`;
    const url = address.href;
    const pool = new pg.Pool({ connectionString: url });
    const stop = async (): Promise<void> => {
        await pool.end();
        await server.query(`drop database ${name} with (force)`);
        await server.end();
    };
    try {
        await pool.query(await readFile(MIGRATION, 'utf8'));
    } catch (error) {
        await stop();
        throw error;
    }
    return { queries: drizzle(pool), stop, url };
}
