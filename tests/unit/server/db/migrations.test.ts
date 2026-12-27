import { readFileSync } from 'node:fs';
import path from 'node:path';

import { DrizzleQueryError } from 'drizzle-orm/errors';
import pg from 'pg';
import { describe, expect, it } from 'vitest';
import { createFakeDatabase } from '~tests/unit/server/fakeDatabase';

import {
    applyMigrations,
    failureText,
    pendingMigrations,
} from '~/server/db/migrations';

const PASSWORD = 'hunter2secret';
const HOST = 'db.example.test';
const DATABASE_URL = `postgres://owner:${PASSWORD}@${HOST}/site`;
const STATEMENT = 'alter table "a" add constraint "b"';

const entries = [
    { tag: '0000_first', when: 1 },
    { tag: '0001_second', when: 2 },
    { tag: '0002_third', when: 3 },
];

function refusedStatement(): DrizzleQueryError {
    const cause = new pg.DatabaseError(
        'relation "a" does not exist',
        1,
        'error',
    );
    cause.code = '42P01';
    cause.hint = 'Create it first.';
    return new DrizzleQueryError(STATEMENT, [], cause);
}

describe('pendingMigrations', () => {
    it('lists what the database does not have yet', () => {
        expect(pendingMigrations(entries, new Set([1, 2]))).toEqual([
            { tag: '0002_third', when: 3 },
        ]);
        expect(pendingMigrations(entries, new Set())).toEqual(entries);
        expect(pendingMigrations(entries, new Set([1, 2, 3]))).toEqual([]);
    });

    it('refuses a gap that drizzle would skip in silence', () => {
        expect(() => pendingMigrations(entries, new Set([1, 3]))).toThrow(
            '0001_second',
        );
    });
});

describe('applyMigrations', () => {
    it('passes on the refusal of a statement', async () => {
        const { database } = createFakeDatabase(({ text }) => {
            if (text.startsWith('CREATE TABLE "sadranl_')) {
                throw new Error('refused');
            }
            return [];
        });
        await expect(
            applyMigrations(database as never, 'drizzle'),
        ).rejects.toMatchObject({ cause: { message: 'refused' } });
    });

    it('fails when the history does not hold them afterwards', async () => {
        const { database } = createFakeDatabase(() => []);
        await expect(
            applyMigrations(database as never, 'drizzle'),
        ).rejects.toThrow('Not applied: 0000_');
    });

    it('is what the package command runs', () => {
        const manifest: unknown = JSON.parse(
            readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'),
        );
        expect(manifest).toHaveProperty(
            ['scripts', 'db:migrate'],
            'bun ./src/server/db/migrate.ts',
        );
    });

    it('is the only way to change a database that is not local', () => {
        const manifest: unknown = JSON.parse(
            readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'),
        );
        expect(manifest).toHaveProperty(
            ['scripts', 'db:push'],
            expect.stringMatching(/^bun run db:bootstrap && /u),
        );
    });
});

describe('failureText', () => {
    it('shows the error of Postgres and the statement', () => {
        expect(failureText(refusedStatement(), DATABASE_URL)).toBe(
            [
                'relation "a" does not exist (42P01)',
                'hint: Create it first.',
                `Statement: ${STATEMENT}`,
            ].join('\n'),
        );
    });

    it.each([
        new Error(`getaddrinfo ENOTFOUND ${HOST}`),
        new Error(`"${DATABASE_URL}" cannot be parsed`),
        new AggregateError([new Error(`refused by ${HOST}`)], 'refused'),
        `password ${PASSWORD}`,
    ])('hides the connection in %s', (error) => {
        const text = failureText(error, DATABASE_URL);
        expect(text).toContain('[hidden]');
        expect(text).not.toContain(PASSWORD);
        expect(text).not.toContain(HOST);
    });

    it('hides the password of the site in a refused statement', () => {
        const sitePassword = 'a1'.repeat(16);
        const error = new DrizzleQueryError(
            `alter role site with password '${sitePassword}'`,
            [],
            new pg.DatabaseError('permission denied', 1, 'error'),
        );
        expect(failureText(error, DATABASE_URL, sitePassword)).toBe(
            [
                'permission denied (no code)',
                "Statement: alter role site with password '[hidden]'",
            ].join('\n'),
        );
    });
});
