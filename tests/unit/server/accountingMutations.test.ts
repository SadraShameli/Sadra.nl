import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    FakeEBoekhoudenApi,
    type FakeMutation,
} from '~tests/unit/lib/accounting/eboekhouden-fake-api';

import { IsoDate } from '~/lib/accounting/core/date';
import { CredentialKind } from '~/lib/accounting/credentials/index';
import { AccountingGrouping } from '~/lib/accounting/visualization';
import { errorText } from '~/lib/i18n/ErrorText';
import { accountingRouter } from '~/server/api/routers/accounting';
import { createCallerFactory, createTRPCRouter } from '~/server/api/trpc';

import {
    assertUserScopedWhere,
    createFakeDatabase,
    type FakeRow,
    insertedColumnValues,
    readTable,
    writeTable,
} from './fakeDatabase';

vi.mock('~/environment', () => ({ environment: { NODE_ENV: 'test' } }));
const current = vi.hoisted(() => ({ database: {} }));

vi.mock('~/server/db', async () => {
    const { databaseSchema } = await import('~/server/db/databaseSchema');
    const db = new Proxy(
        {},
        { get: (_target, key): unknown => Reflect.get(current.database, key) },
    );
    return { ...databaseSchema, db };
});
vi.mock('~/lib/auth/server', () => ({
    auth: { api: { getSession: vi.fn() } },
}));
vi.mock('~/lib/email', () => ({}));
vi.mock('~/lib/crypto/secrets', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    openSecret: () => Promise.resolve('secret'),
}));
vi.mock('~/lib/notify', () => ({ scheduleFanOut: vi.fn() }));

const ROOT_ID = 'root-1';
const ROOT = { user: { email: 'root@x.test', id: ROOT_ID, role: 'root' } };
const CREDENTIAL_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const RULE_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3302';
const OTHER_RULE_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3303';
const TODAY = new Date('2026-10-18T12:00:00');
const FIRST_BOOKING_DAY = IsoDate.parse('2025-06-01');
const BOOKINGS_PER_DAY = 6;
const BOOKED_DAYS = 494;
const PAGE = 25;

const LEDGER: FakeMutation[] = Array.from(
    { length: BOOKED_DAYS * BOOKINGS_PER_DAY },
    (_, index) => ({
        date: IsoDate.addDays(
            FIRST_BOOKING_DAY,
            Math.floor(index / BOOKINGS_PER_DAY),
        ),
        id: index + 1,
    }),
);

const RULE_TABLE = 'sadranl_accounting_importer_rule';

const CREDENTIAL_ROW = {
    ciphertext: 'sealed',
    created_at: new Date('2026-01-01T00:00:00Z'),
    id: CREDENTIAL_ID,
    is_active: true,
    kind: CredentialKind.EBoekhouden,
    label: 'Main',
    meta: {},
    updated_at: new Date('2026-01-01T00:00:00Z'),
    user_id: ROOT_ID,
};

function callerWithCredential(rules: readonly FakeRow[] = []) {
    const { database, queries } = createFakeDatabase((query) => {
        if (writeTable(query) === RULE_TABLE) return [{ id: RULE_ID }];
        if (readTable(query) === RULE_TABLE) return [...rules];
        return query.text.startsWith('select') ? [CREDENTIAL_ROW] : [];
    });
    current.database = database;
    const caller = createCallerFactory(
        createTRPCRouter({ accounting: accountingRouter }),
    )({ db: database, headers: new Headers(), session: ROOT as never });
    return { caller, queries };
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('accounting mutations router', () => {
    it('reads each ledger month for a selection longer than 48 months', async () => {
        const api = new FakeEBoekhoudenApi([]);
        const requests: { from: null | string; to: null | string }[] = [];
        const range = { from: '2020-12-14', to: '2026-03-04' };
        const { caller, queries } = callerWithCredential();

        vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
            const url = new URL(input instanceof Request ? input.url : input);
            if (!url.pathname.endsWith('/ledger/balances')) {
                return Promise.resolve(api.respond(input, init));
            }
            requests.push({
                from: url.searchParams.get('from'),
                to: url.searchParams.get('to'),
            });
            return Promise.resolve(Response.json({ count: 0 }));
        });

        const report = await caller.accounting.visualizations.ledgerMovements({
            credentialId: CREDENTIAL_ID,
            grouping: AccountingGrouping.Month,
            range,
        });

        expect(report).toHaveLength(64);
        expect(report[0]).toMatchObject({ from: range.from, to: '2020-12-31' });
        expect(report.at(-1)).toMatchObject({
            from: '2026-03-01',
            to: range.to,
        });
        expect(requests).toEqual(report.map(({ from, to }) => ({ from, to })));
        for (const read of queries) {
            if (read.text.startsWith('select'))
                assertUserScopedWhere(read, ROOT_ID);
        }
    });

    it('aggregates all mutation pages on a scoped read without using mutation details', async () => {
        const api = FakeEBoekhoudenApi.serve(LEDGER);
        const { caller, queries } = callerWithCredential();

        const history = await caller.accounting.visualizations.history({
            credentialId: CREDENTIAL_ID,
        });

        expect(history.canReadLedgerMovements).toBe(true);
        expect(
            history.activity.reduce((count, entry) => count + entry.count, 0),
        ).toBe(LEDGER.length);
        expect(history.activity[0]).not.toHaveProperty('externalId');
        expect(api.detailRequests).toEqual([]);
        expect(
            api.mutationRequests.map((request) =>
                request.searchParams.get('offset'),
            ),
        ).toEqual(['0', '2000']);
        for (const read of queries) {
            if (read.text.startsWith('select'))
                assertUserScopedWhere(read, ROOT_ID);
        }
    });

    it('fails a corrupt later page without exposing provider content', async () => {
        const api = new FakeEBoekhoudenApi(LEDGER);
        const { caller } = callerWithCredential();
        vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
            const url = new URL(input instanceof Request ? input.url : input);
            return Promise.resolve(
                url.pathname.endsWith('/mutation') &&
                    url.searchParams.get('offset') === '2000'
                    ? Response.json({ error: 'private-response-body' })
                    : api.respond(input, init),
            );
        });

        await expect(
            caller.accounting.visualizations.history({
                credentialId: CREDENTIAL_ID,
            }),
        ).rejects.toMatchObject({
            code: 'BAD_GATEWAY',
            message: errorText('accounting.historyUnavailable'),
        });
    });

    it.each([
        { amount: false },
        { amount: '' },
        { id: null },
        { ledgerId: null },
    ])('rejects a malformed mutation header %j', async (fields) => {
        const api = new FakeEBoekhoudenApi([]);
        const { caller } = callerWithCredential();
        vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
            const url = new URL(input instanceof Request ? input.url : input);
            const header = {
                amount: 0,
                date: '2024-02-29',
                id: 1,
                ledgerId: 1,
                type: 5,
                ...fields,
            };
            return Promise.resolve(
                url.pathname.endsWith('/mutation')
                    ? Response.json({ count: 1, items: [header] })
                    : api.respond(input, init),
            );
        });

        await expect(
            caller.accounting.visualizations.history({
                credentialId: CREDENTIAL_ID,
            }),
        ).rejects.toMatchObject({ code: 'BAD_GATEWAY' });
    });

    it('turns a page with only the requests that page needs, without recounting the ledger', async () => {
        const api = FakeEBoekhoudenApi.serve(LEDGER);
        const { caller } = callerWithCredential();

        const page = await caller.accounting.mutations.list({
            credentialId: CREDENTIAL_ID,
            limit: PAGE,
            offset: PAGE,
        });

        expect(api.mutationRequests).toHaveLength(1);
        expect(page).toHaveLength(PAGE);
    });

    it('counts the mutations of a date range on its own, for the caller only', async () => {
        FakeEBoekhoudenApi.serve(LEDGER);
        const { caller, queries } = callerWithCredential();

        const total = await caller.accounting.mutations.count({
            credentialId: CREDENTIAL_ID,
        });
        const october = await caller.accounting.mutations.count({
            credentialId: CREDENTIAL_ID,
            dateFrom: '2026-10-01',
            dateTo: '2026-10-07',
        });

        expect(total).toBe(LEDGER.length);
        expect(october).toBe(7 * BOOKINGS_PER_DAY);
        const reads = queries.filter((query) =>
            query.text.startsWith('select'),
        );
        expect(reads.length).toBeGreaterThan(0);
        for (const read of reads) assertUserScopedWhere(read, ROOT_ID);
    });
});

it('saves the order of the rules with one statement for the caller only', async () => {
    const { caller, queries } = callerWithCredential();
    await caller.accounting.rules.reorder({
        credentialId: CREDENTIAL_ID,
        orderedIds: [OTHER_RULE_ID, RULE_ID],
    });
    const writes = queries.filter((query) => writeTable(query) !== null);
    const [update] = writes;
    if (!update) throw new Error('no update issued');
    expect(writes).toHaveLength(1);
    assertUserScopedWhere(update, ROOT_ID);
    expect(update.text).toMatch(/ where .*"credential_id" = \$\d+/u);
    expect(update.params.slice(0, 4)).toEqual([RULE_ID, 1, OTHER_RULE_ID, 0]);
    expect(update.params.slice(-2)).toEqual([CREDENTIAL_ID, ROOT_ID]);
});

it('puts a new rule behind the last one, also after some were deleted', async () => {
    const { caller, queries } = callerWithCredential([
        { sort_order: 4 },
        { sort_order: 29 },
    ]);
    await caller.accounting.rules.create({
        credentialId: CREDENTIAL_ID,
        direction: 'OUT',
        display: 'Shop',
        ledger: { id: '1', label: 'Costs' },
        match: 'shop',
        taxCode: 'GEEN',
    });
    const insert = queries.find((query) => writeTable(query) === RULE_TABLE);
    if (!insert) throw new Error('no insert issued');
    expect(insertedColumnValues(insert, 'sort_order')).toEqual([30]);
});
