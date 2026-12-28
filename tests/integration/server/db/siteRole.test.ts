import { randomBytes } from 'node:crypto';

import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { isLocalDatabase } from '~/server/db/DatabaseConnection';
import { grantSiteRole, SITE_ROLE } from '~/server/db/siteRole';

const OWNER_URL = process.env.SITE_ROLE_DATABASE_URL ?? '';
const NAME = `site_role_${randomBytes(8).toString('hex')}`;
const NOT_ALLOWED = { code: '42501' };

function clientOn(name: string, login?: { password: string }): pg.Client {
    const url = new URL(OWNER_URL);
    url.pathname = `/${name}`;
    if (login) {
        url.username = SITE_ROLE;
        url.password = login.password;
    }
    return new pg.Client({ connectionString: url.href });
}

describe.skipIf(OWNER_URL === '')(
    'the login of the site (needs SITE_ROLE_DATABASE_URL)',
    () => {
        const password = randomBytes(32).toString('hex');
        const cleanups: (() => Promise<unknown>)[] = [];
        let owner: pg.Client;
        let site: pg.Client;

        beforeAll(async () => {
            if (!isLocalDatabase(OWNER_URL)) {
                throw new Error('SITE_ROLE_DATABASE_URL is not local');
            }
            const server = new pg.Client({ connectionString: OWNER_URL });
            await server.connect();
            cleanups.push(() => server.end());
            const { rowCount } = await server.query(
                'select 1 from pg_roles where rolname = $1',
                [SITE_ROLE],
            );
            if (rowCount !== 0) {
                throw new Error(`Drop the role ${SITE_ROLE} here first`);
            }
            await server.query(`create database ${NAME}`);
            cleanups.push(
                () => server.query(`drop role if exists ${SITE_ROLE}`),
                () => server.query(`drop database ${NAME}`),
            );
            owner = clientOn(NAME);
            await owner.connect();
            cleanups.push(() => owner.end());
            await owner.query(`
                create table kept (id serial primary key, name text not null);
                create schema drizzle;
                create table drizzle.history (id int);
            `);
            await grantSiteRole(drizzle(owner), password);
            site = clientOn(NAME, { password });
            await site.connect();
            cleanups.push(() => site.end());
        });

        afterAll(async () => {
            for (const clean of cleanups.toReversed()) await clean();
        });

        it('logs in as itself', async () => {
            const { rows } = await site.query(
                'select current_user::text as name',
            );
            expect(rows).toEqual([{ name: SITE_ROLE }]);
        });

        it('writes, reads and deletes rows', async () => {
            await site.query("insert into kept (name) values ('first')");
            await site.query("update kept set name = 'second'");
            const { rows } = await site.query('select name from kept');
            expect(rows).toEqual([{ name: 'second' }]);
            const { rowCount } = await site.query('delete from kept');
            expect(rowCount).toBe(1);
        });

        it('takes the next number of a sequence', async () => {
            const next = "select nextval('kept_id_seq')::int as id";
            const first = await site.query<{ id: number }>(next);
            const second = await site.query<{ id: number }>(next);
            expect(second.rows[0]?.id).toBe((first.rows[0]?.id ?? 0) + 1);
        });

        it('locks rows and takes the locks the site uses', async () => {
            await site.query('begin');
            await site.query(
                "select pg_advisory_xact_lock(hashtextextended('user', 0))",
            );
            await site.query('select id from kept for update');
            await site.query('select id from kept for share');
            const { command } = await site.query('commit');
            expect(command).toBe('COMMIT');
        });

        it('reaches a new table after the next migration', async () => {
            await owner.query('create table later (id serial primary key)');
            const write = 'insert into later default values';
            await expect(site.query(write)).rejects.toMatchObject(NOT_ALLOWED);
            await grantSiteRole(drizzle(owner), password);
            expect((await site.query(write)).rowCount).toBe(1);
        });

        it.each([
            'create table extra (id int)',
            'drop table kept',
            'truncate kept',
            'alter table kept add column extra int',
            'create role other',
            "copy kept to program 'true'",
            'select id from drizzle.history',
        ])('is refused: %s', async (statement) => {
            await expect(site.query(statement)).rejects.toMatchObject(
                NOT_ALLOWED,
            );
        });
    },
);
