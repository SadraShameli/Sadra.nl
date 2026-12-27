import { describe, expect, it } from 'vitest';

import {
    grantSiteRole,
    hasSiteRole,
    SITE_ROLE,
    siteRolePassword,
} from '~/server/db/siteRole';

import {
    createFakeDatabase,
    TransactionStep,
    transactionSteps,
} from '~tests/unit/server/fakeDatabase';

const PASSWORD = 'a1'.repeat(16);
const ROLE_QUERY = 'select 1 from pg_roles';

function createDatabase(isRoleKnown: boolean) {
    return createFakeDatabase(({ text }) =>
        isRoleKnown && text.startsWith(ROLE_QUERY) ? [{ found: 1 }] : [],
    );
}

async function statementsOf(isRoleKnown: boolean): Promise<string[]> {
    const { database, queries } = createDatabase(isRoleKnown);
    await grantSiteRole(database as never, PASSWORD);
    return queries.map(({ text }) => text);
}

describe('grantSiteRole', () => {
    it('makes the role once and then sets its password again', async () => {
        const login = [
            `role ${SITE_ROLE} with login nosuperuser nocreatedb nocreaterole`,
            `noreplication nobypassrls password '${PASSWORD}'`,
        ].join(' ');

        expect(await statementsOf(false)).toContain(`create ${login}`);
        expect(await statementsOf(true)).toContain(`alter ${login}`);
    });

    it('grants the rows and sequences of every table, nothing else', async () => {
        const statements = await statementsOf(true);

        expect(
            statements.filter((statement) => statement.startsWith('grant')),
        ).toEqual(
            [
                'usage on schema public',
                'select, insert, update, delete on all tables in schema public',
                'usage, select on all sequences in schema public',
            ].map((right) => `grant ${right} to ${SITE_ROLE}`),
        );
    });

    it('changes the role and its rights together', async () => {
        const { database, queries } = createFakeDatabase(({ text }) => {
            if (text.startsWith('grant usage, select')) {
                throw new Error('refused');
            }
            return [];
        });

        await expect(
            grantSiteRole(database as never, PASSWORD),
        ).rejects.toMatchObject({ cause: { message: 'refused' } });
        expect(transactionSteps(queries)).toEqual([
            TransactionStep.Begin,
            TransactionStep.Rollback,
        ]);
    });
});

describe('hasSiteRole', () => {
    it.each([true, false])('answers %s as the server does', async (isKnown) => {
        const { database } = createDatabase(isKnown);

        await expect(hasSiteRole(database as never)).resolves.toBe(isKnown);
    });
});

describe('siteRolePassword', () => {
    it('leaves the role alone when no password is set', () => {
        expect(siteRolePassword(undefined)).toBeNull();
        expect(siteRolePassword('')).toBeNull();
    });

    it('accepts what the README makes', () => {
        expect(siteRolePassword(PASSWORD)).toBe(PASSWORD);
    });

    it.each(['a1'.repeat(15), `${PASSWORD}@`, `${PASSWORD}'`, `${PASSWORD} `])(
        'refuses %s without repeating it',
        (password) => {
            expect(() => siteRolePassword(password)).toThrow(
                /^SITE_DATABASE_PASSWORD takes letters and digits only, 32 or more\.$/u,
            );
        },
    );
});
