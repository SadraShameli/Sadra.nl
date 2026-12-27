import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { sql } from 'drizzle-orm';
import pg from 'pg';

export const SITE_ROLE = 'site';

const LIMITS =
    'login nosuperuser nocreatedb nocreaterole noreplication nobypassrls';
const PASSWORD = /^[\dA-Za-z]{32,}$/u;
const RIGHTS = [
    'usage on schema public',
    'select, insert, update, delete on all tables in schema public',
    'usage, select on all sequences in schema public',
];

export async function grantSiteRole(
    database: NodePgDatabase,
    password: string,
): Promise<void> {
    await database.transaction(async (transaction) => {
        const verb = (await hasSiteRole(transaction)) ? 'alter' : 'create';
        const secret = pg.escapeLiteral(password);
        const statements = [
            `${verb} role ${SITE_ROLE} with ${LIMITS} password ${secret}`,
            ...RIGHTS.map((right) => `grant ${right} to ${SITE_ROLE}`),
        ];
        for (const statement of statements) {
            await transaction.execute(sql.raw(statement));
        }
    });
}

export async function hasSiteRole(
    database: Pick<NodePgDatabase, 'execute'>,
): Promise<boolean> {
    const { rows } = await database.execute(
        sql`select 1 from pg_roles where rolname = ${SITE_ROLE}`,
    );
    return rows.length > 0;
}

export function siteRolePassword(raw: string | undefined): null | string {
    if (raw === undefined || raw === '') return null;
    if (PASSWORD.test(raw)) return raw;
    throw new Error(
        'SITE_DATABASE_PASSWORD takes letters and digits only, 32 or more.',
    );
}
