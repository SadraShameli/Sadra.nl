import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { accountingRulesSeed } from '~/server/db/seeds/accounting/rules';

import {
    assertInsertedForUser,
    assertUserScopedWhere,
    createFakeDatabase,
    type FakeRow,
    insertedColumnValues,
    type IssuedQuery,
    readTable,
    TransactionStep,
    transactionSteps,
    writeTable,
} from '~tests/unit/server/fakeDatabase';

vi.mock('~/environment', () => ({ environment: { NODE_ENV: 'test' } }));
vi.mock('~/cli/base/ui', () => ({ ui: printed }));

const current = vi.hoisted(() => ({ database: {} }));
const printed = vi.hoisted(() => ({
    heading: vi.fn<(line: string) => void>(),
    note: vi.fn<(line: string) => void>(),
}));

vi.mock('~/server/db', async () => {
    const { databaseSchema } = await import('~/server/db/databaseSchema');
    const db = new Proxy(
        {},
        { get: (_target, key): unknown => Reflect.get(current.database, key) },
    );
    return { ...databaseSchema, db };
});

const CREDENTIALS = 'sadranl_accounting_importer_credential';
const RULES = 'sadranl_accounting_importer_rule';
const BANK_ACCOUNTS = 'sadranl_accounting_importer_bank_account';
const OWNER = 'root-1';
const CREDENTIAL_ID = 'credential-1';
const AMAZON = 'rule:OUT:amazon';
const AMAZON_RULE: FakeRow = {
    direction: 'OUT',
    match: 'amazon',
    sort_order: 7,
};
const OWN_RULE: FakeRow = {
    direction: 'OUT',
    match: 'amazon marketplace',
    sort_order: 7,
};

interface Stored {
    readonly accounts?: readonly FakeRow[];
    readonly isRefused?: boolean;
    readonly keys: null | readonly string[];
    readonly label?: string;
    readonly rules?: readonly FakeRow[];
}

async function seeded({
    accounts = [],
    isRefused = false,
    keys,
    label = 'Main',
    rules = [],
}: Stored): Promise<IssuedQuery[]> {
    const { database, queries } = createFakeDatabase((query) => {
        if (isRefused && writeTable(query) === RULES) {
            throw new Error('refused');
        }
        switch (readTable(query) ?? '') {
            case BANK_ACCOUNTS: {
                return [...accounts];
            }
            case CREDENTIALS: {
                return [
                    {
                        id: CREDENTIAL_ID,
                        label,
                        seeded_keys: keys,
                        user_id: OWNER,
                    },
                ];
            }
            case RULES: {
                return [...rules];
            }
            default: {
                return [];
            }
        }
    });
    current.database = database;
    try {
        await accountingRulesSeed.run();
    } catch (error) {
        if (!isRefused) throw error;
    }
    return queries;
}

function insertsInto(
    queries: readonly IssuedQuery[],
    table: string,
): IssuedQuery[] {
    return queries.filter(
        (query) =>
            query.text.startsWith('insert') && writeTable(query) === table,
    );
}

function addedTo(
    queries: readonly IssuedQuery[],
    table: string,
    column: string,
): unknown[] {
    return insertsInto(queries, table).flatMap((query) =>
        insertedColumnValues(query, column),
    );
}

function rememberedKeys(queries: readonly IssuedQuery[]): string[] {
    const [update, ...others] = queries.filter(({ text }) =>
        text.startsWith('update'),
    );
    if (update === undefined) throw new Error('no keys were written');
    expect(others).toEqual([]);
    expect(writeTable(update)).toBe(CREDENTIALS);
    expect(update.text).toContain('set "seeded_keys" = $1 where');
    return z.array(z.string()).parse(JSON.parse(String(update.params[0])));
}

function told(): string {
    return printed.note.mock.calls.map(([line]) => line).join('\n');
}

async function allKeys(): Promise<string[]> {
    return rememberedKeys(await seeded({ keys: [] }));
}

describe('the seed of the booking rules', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it.each([[null], [[]]])(
        'gives a credential without rules the whole list, in its order (keys %j)',
        async (keys) => {
            const queries = await seeded({ keys });
            const matches = addedTo(queries, RULES, 'match');

            expect(matches).toContain('amazon');
            expect(addedTo(queries, RULES, 'sort_order')).toEqual(
                matches.map((_, index) => index),
            );
            expect(addedTo(queries, BANK_ACCOUNTS, 'currency')).toEqual([
                'EUR',
                'USD',
            ]);
            expect(rememberedKeys(queries)).toHaveLength(matches.length + 2);
            expect(printed.heading).not.toHaveBeenCalled();
        },
    );

    it('adds nothing to rules from before the keys, and names what is not there', async () => {
        const queries = await seeded({
            accounts: [{ currency: 'EUR' }],
            keys: null,
            rules: [AMAZON_RULE],
        });

        expect(insertsInto(queries, RULES)).toEqual([]);
        expect(insertsInto(queries, BANK_ACCOUNTS)).toEqual([]);
        expect(rememberedKeys(queries)).toEqual(await allKeys());
        expect(told()).toContain('bank account USD: 0006 Wise Business - USD');
        expect(told()).toContain(
            'rule OUT "coolblue": Coolblue, 0003 Trading Hardware, HOOG_INK_21',
        );
        expect(told()).not.toContain('"amazon"');
        expect(told()).not.toContain('bank account EUR');
    });

    it('knows a credential from before by its bank accounts when every rule was deleted', async () => {
        const queries = await seeded({
            accounts: [{ currency: 'EUR' }],
            keys: null,
        });

        expect(insertsInto(queries, RULES)).toEqual([]);
        expect(insertsInto(queries, BANK_ACCOUNTS)).toEqual([]);
        expect(told()).toContain('rule OUT "amazon"');
    });

    it('holds the credential, so that two runs wait for each other', async () => {
        const queries = await seeded({ keys: [] });

        expect(
            queries.find((query) => query.text.includes('"seeded_keys"'))?.text,
        ).toMatch(/ for update$/u);
    });

    it('puts a rule that is new in the code behind the rules of the owner', async () => {
        const keys = (await allKeys()).filter((key) => key !== AMAZON);
        const queries = await seeded({ keys, rules: [OWN_RULE] });

        expect(addedTo(queries, RULES, 'match')).toEqual(['amazon']);
        expect(addedTo(queries, RULES, 'sort_order')).toEqual([8]);
        expect(insertsInto(queries, BANK_ACCOUNTS)).toEqual([]);
        expect(rememberedKeys(queries)).toContain(AMAZON);
    });

    it('brings nothing back that was deleted or got another match', async () => {
        const queries = await seeded({
            keys: await allKeys(),
            rules: [OWN_RULE],
        });

        expect(insertsInto(queries, RULES)).toEqual([]);
        expect(insertsInto(queries, BANK_ACCOUNTS)).toEqual([]);
        expect(told()).toBe('');
    });

    it('leaves a rule alone that the owner made first, also after its deletion', async () => {
        const keys = (await allKeys()).filter((key) => key !== AMAZON);
        const queries = await seeded({ keys, rules: [AMAZON_RULE] });

        expect(insertsInto(queries, RULES)).toEqual([]);
        expect(rememberedKeys(queries)).toContain(AMAZON);
    });

    it.each(['Main - Rise', 'Main - Wise Personal'])(
        'never changes a bank account of %s',
        async (label) => {
            const queries = await seeded({
                accounts: [{ currency: 'EUR' }, { currency: 'USD' }],
                keys: [],
                label,
            });

            expect(insertsInto(queries, BANK_ACCOUNTS)).toEqual([]);
        },
    );

    it('remembers the keys together with the rows, or not at all', async () => {
        const done = await seeded({ keys: [] });
        expect(transactionSteps(done)).toEqual([
            TransactionStep.Begin,
            TransactionStep.Commit,
        ]);

        const refused = await seeded({ isRefused: true, keys: [] });
        expect(transactionSteps(refused)).toEqual([
            TransactionStep.Begin,
            TransactionStep.Rollback,
        ]);
    });

    it('asks for one credential of one user, never for its secret', async () => {
        const [list, ...queries] = await seeded({ keys: [] });
        const steps = new Set<string>(Object.values(TransactionStep));

        expect(list?.text).not.toContain('ciphertext');
        for (const query of queries) {
            if (steps.has(query.text)) continue;
            expect(query.text).not.toContain('ciphertext');
            expect(query.text).not.toContain('do update');
            if (query.text.startsWith('insert')) {
                assertInsertedForUser(query, OWNER);
                expect(
                    new Set(insertedColumnValues(query, 'credential_id')),
                ).toEqual(new Set([CREDENTIAL_ID]));
            } else {
                assertUserScopedWhere(query, OWNER);
                expect(query.params).toContain(CREDENTIAL_ID);
            }
        }
    });
});
