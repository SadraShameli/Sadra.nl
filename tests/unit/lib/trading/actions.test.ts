import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assessment } from '~tests/unit/app/trade-checklist/assessmentFixture';
import {
    assertInsertedForUser,
    assertUserScopedWhere,
    type FakeRow,
    insertedColumnValues,
    type IssuedQuery,
    readTable,
    TransactionStep,
    transactionSteps,
    writeTable,
} from '~tests/unit/server/fakeDatabase';

import { ActionRefusal } from '~/lib/auth/refusedLogin';
import { Locale } from '~/lib/i18n/Locale';
import { LOCALE_HEADER } from '~/lib/i18n/localeHeader';
import { textIn } from '~/lib/i18n/textIn';
import {
    cloneTradingPlan,
    createDefaultTradingPlan,
    createTradingPlan,
    deleteAllAssessments,
    deleteAssessment,
    deletePrep,
    deleteTradingPlan,
    recordAssessmentOutcome,
    reorderTradingPlans,
    saveAssessment,
    savePrep,
    setActiveTradingPlan,
    updateTradingPlan,
} from '~/lib/trading/actions';
import { dateKey } from '~/lib/trading/analytics';
import { DEFAULT_PLAN } from '~/lib/trading/defaults';
import { shownPlan } from '~/lib/trading/planText';

const USER_ID = 'user-trading-actions';
const PLAN_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_PLAN_ID = '00000000-0000-4000-8000-000000000003';
const ASSESSMENT_ID = '00000000-0000-4000-8000-000000000002';
const TRADING_PLAN_TABLE = /trading_plan$/;
const LOCK_IN_ID_ORDER = /order by "sadranl_trading_plan"."id" for update$/u;
const ACTIVE_AND_OTHER_PLAN = [
    { id: PLAN_ID, is_active: true, sort_order: 0 },
    { id: OTHER_PLAN_ID, is_active: false, sort_order: 1 },
];
const DEFAULT_PLAN_LOCK = `trading-default-plan:${USER_ID}`;

interface FakeState {
    queries: IssuedQuery[];
    respond: (query: IssuedQuery) => FakeRow[];
}

const fake = vi.hoisted(() => {
    const state: FakeState = { queries: [], respond: () => [] };
    return state;
});

const refresh = vi.hoisted(() => vi.fn());

const request = vi.hoisted(() => ({ headers: new Headers() }));

vi.mock('next/headers', () => ({
    headers: () => Promise.resolve(request.headers),
}));

vi.mock('next/cache', () => ({ refresh }));

const login = vi.hoisted((): { userId: null | string } => ({
    userId: 'user-trading-actions',
}));

vi.mock('~/lib/auth/server', () => ({
    getServerSession: () =>
        Promise.resolve(
            login.userId === null ? null : { user: { id: login.userId } },
        ),
}));

vi.mock('~/server/db', async () => {
    const { createFakeDatabase } =
        await import('~tests/unit/server/fakeDatabase');
    const tradingSchema = await import('~/server/db/schemas/trading');
    const { database, queries } = createFakeDatabase((query) =>
        fake.respond(query),
    );
    fake.queries = queries;
    return { db: database, ...tradingSchema };
});

function inserts(): IssuedQuery[] {
    return fake.queries.filter((query) => query.text.startsWith('insert into'));
}

function writes(): IssuedQuery[] {
    return fake.queries.filter((query) => writeTable(query) !== null);
}

async function redirectDigest(action: Promise<unknown>): Promise<string> {
    try {
        await action;
    } catch (error) {
        return error instanceof Error && 'digest' in error
            ? String(error.digest)
            : '';
    }
    return '';
}

function expectCheckUnderLock(): void {
    const [begin, lock, check] = fake.queries;
    expect(begin?.text).toBe(TransactionStep.Begin);
    expect(lock?.text).toBe(
        'select pg_advisory_xact_lock(hashtextextended($1, 0))',
    );
    expect(lock?.params).toEqual([DEFAULT_PLAN_LOCK]);
    if (!check) throw new Error('no existence check issued');
    expect(readTable(check)).toMatch(TRADING_PLAN_TABLE);
    assertUserScopedWhere(check, USER_ID);
}

function firstLock(): IssuedQuery {
    const [begin, lock] = fake.queries;
    expect(begin?.text).toBe(TransactionStep.Begin);
    if (!lock) throw new Error('no plans were locked');
    assertUserScopedWhere(lock, USER_ID);
    return lock;
}

function withPlans(plans: FakeRow[]): FakeState['respond'] {
    return (query) => (readTable(query) === null ? [] : plans);
}

describe('deleteTradingPlan', () => {
    beforeEach(() => {
        fake.queries.length = 0;
    });

    it('hands the active mark to another plan of the same user only', async () => {
        fake.respond = withPlans(ACTIVE_AND_OTHER_PLAN);
        await expect(
            deleteTradingPlan({ planId: PLAN_ID }, USER_ID),
        ).rejects.toThrow('NEXT_REDIRECT');
        expect(writes()).toHaveLength(2);
        for (const write of writes()) assertUserScopedWhere(write, USER_ID);
        expect(writes().at(1)?.params).toContain(OTHER_PLAN_ID);
    });

    it('locks the plans, then deletes and hands over in one transaction', async () => {
        fake.respond = withPlans(ACTIVE_AND_OTHER_PLAN);
        expect(
            await redirectDigest(
                deleteTradingPlan({ planId: PLAN_ID }, USER_ID),
            ),
        ).toContain('success=plan_deleted');
        expect(firstLock().text).toMatch(LOCK_IN_ID_ORDER);
        expect(fake.queries.at(-1)?.text).toBe(TransactionStep.Commit);
        expect(transactionSteps(fake.queries)).toEqual([
            TransactionStep.Begin,
            TransactionStep.Commit,
        ]);
    });

    it('hands the active mark to the plan that stands first', async () => {
        fake.respond = withPlans([
            { id: ASSESSMENT_ID, is_active: false, sort_order: 2 },
            { id: PLAN_ID, is_active: true, sort_order: 0 },
            { id: OTHER_PLAN_ID, is_active: false, sort_order: 1 },
        ]);
        await redirectDigest(deleteTradingPlan({ planId: PLAN_ID }, USER_ID));
        expect(writes().at(1)?.params).toContain(OTHER_PLAN_ID);
    });

    it.each([
        {
            error: 'plan_last_remaining',
            plans: [{ id: PLAN_ID, is_active: true }],
        },
        {
            error: 'plan_not_found',
            plans: [
                { id: OTHER_PLAN_ID, is_active: true },
                { id: ASSESSMENT_ID, is_active: false },
            ],
        },
    ])('deletes nothing and says $error', async ({ error, plans }) => {
        fake.respond = withPlans(plans);
        expect(
            await redirectDigest(
                deleteTradingPlan({ planId: PLAN_ID }, USER_ID),
            ),
        ).toContain(`error=${error}`);
        expect(writes()).toEqual([]);
        expect(transactionSteps(fake.queries)).toEqual([
            TransactionStep.Begin,
            TransactionStep.Rollback,
        ]);
    });
});

describe('setActiveTradingPlan', () => {
    beforeEach(() => {
        fake.queries.length = 0;
        refresh.mockClear();
    });

    it('leaves only the chosen plan of the user active', async () => {
        fake.respond = withPlans(ACTIVE_AND_OTHER_PLAN);
        await setActiveTradingPlan({ planId: OTHER_PLAN_ID }, USER_ID);
        expect(firstLock().text).toMatch(LOCK_IN_ID_ORDER);
        const [write, ...others] = writes();
        if (!write) throw new Error('no update issued');
        expect(others).toEqual([]);
        assertUserScopedWhere(write, USER_ID);
        expect(write.text).toContain(
            'set "is_active" = "sadranl_trading_plan"."id" = $1',
        );
        expect(write.params).toEqual([OTHER_PLAN_ID, USER_ID]);
        expect(transactionSteps(fake.queries)).toEqual([
            TransactionStep.Begin,
            TransactionStep.Commit,
        ]);
        expect(refresh).toHaveBeenCalledOnce();
    });

    it('keeps the active plan when the chosen one is gone', async () => {
        fake.respond = withPlans([{ id: OTHER_PLAN_ID, is_active: true }]);
        expect(
            await redirectDigest(
                setActiveTradingPlan({ planId: PLAN_ID }, USER_ID),
            ),
        ).toContain('error=plan_not_found');
        expect(writes()).toEqual([]);
        expect(transactionSteps(fake.queries)).toEqual([
            TransactionStep.Begin,
            TransactionStep.Rollback,
        ]);
        expect(refresh).not.toHaveBeenCalled();
    });
});

describe('reorderTradingPlans', () => {
    it('saves every place with one statement for the user only', async () => {
        fake.queries.length = 0;
        fake.respond = () => [];
        await reorderTradingPlans(
            { orderedIds: [OTHER_PLAN_ID, PLAN_ID] },
            USER_ID,
        );
        expect(firstLock().text).toMatch(LOCK_IN_ID_ORDER);
        const [update, ...others] = writes();
        if (!update) throw new Error('no update issued');
        expect(others).toEqual([]);
        expect(writeTable(update)).toMatch(TRADING_PLAN_TABLE);
        assertUserScopedWhere(update, USER_ID);
        expect(update.params).toEqual([
            PLAN_ID,
            1,
            OTHER_PLAN_ID,
            0,
            OTHER_PLAN_ID,
            PLAN_ID,
            USER_ID,
        ]);
    });
});

describe('updateTradingPlan', () => {
    const input = { config: DEFAULT_PLAN, name: 'Winter', planId: PLAN_ID };

    it('confirms a plan it has updated', async () => {
        fake.respond = () => [{ id: PLAN_ID }];
        expect(
            await redirectDigest(updateTradingPlan(input, USER_ID)),
        ).toContain('success=plan_saved');
    });

    it('does not claim a save when no plan was updated', async () => {
        fake.respond = () => [];
        const digest = await redirectDigest(updateTradingPlan(input, USER_ID));
        expect(digest).toContain('error=plan_not_found');
        expect(digest).not.toContain('plan_saved');
    });
});

describe('createTradingPlan', () => {
    beforeEach(() => {
        fake.queries.length = 0;
        request.headers = new Headers();
    });

    it.each([
        { isActive: true, plans: [], title: 'the first plan active' },
        {
            isActive: false,
            plans: ACTIVE_AND_OTHER_PLAN,
            title: 'a later plan inactive',
        },
    ])('makes $title, under one lock', async ({ isActive, plans }) => {
        fake.respond = (query) =>
            query.text.includes(' returning ')
                ? [{ id: PLAN_ID }]
                : withPlans(plans)(query);
        const digest = await redirectDigest(
            createTradingPlan({ name: 'Winter' }, USER_ID),
        );
        expect(digest).toContain('success=plan_created');
        expect(digest).toContain(`plan=${PLAN_ID}`);
        expectCheckUnderLock();
        const [insert, ...others] = inserts();
        if (!insert) throw new Error('no insert issued');
        expect(others).toEqual([]);
        assertInsertedForUser(insert, USER_ID);
        expect(insertedColumnValues(insert, 'is_active')).toEqual([isActive]);
        expect(transactionSteps(fake.queries)).toEqual([
            TransactionStep.Begin,
            TransactionStep.Commit,
        ]);
        expect(fake.queries.at(-1)?.text).toBe(TransactionStep.Commit);
    });
});

describe('createDefaultTradingPlan', () => {
    beforeEach(() => {
        fake.queries.length = 0;
        fake.respond = () => [];
        refresh.mockClear();
        request.headers = new Headers();
    });

    it('creates the active default plan for a user who has none', async () => {
        await createDefaultTradingPlan(USER_ID);
        const [insert] = inserts();
        if (!insert) throw new Error('no insert issued');
        expect(writeTable(insert)).toMatch(TRADING_PLAN_TABLE);
        assertInsertedForUser(insert, USER_ID);
        expect(insertedColumnValues(insert, 'name')).toEqual([
            'My trading plan',
        ]);
        expect(insertedColumnValues(insert, 'is_active')).toEqual([true]);
        expect(insertedColumnValues(insert, 'config')).toEqual([
            JSON.stringify(DEFAULT_PLAN),
        ]);
        expect(refresh).toHaveBeenCalledOnce();
    });

    it('stores the standard plan in English for a Dutch reader too', async () => {
        request.headers = new Headers({ [LOCALE_HEADER]: Locale.Dutch });
        await createDefaultTradingPlan(USER_ID);
        const [insert] = inserts();
        if (!insert) throw new Error('no insert issued');
        expect(insertedColumnValues(insert, 'name')).toEqual([
            'My trading plan',
        ]);
        expect(insertedColumnValues(insert, 'config')).toEqual([
            JSON.stringify(DEFAULT_PLAN),
        ]);
    });

    it('takes a per-user lock before checking, inside one transaction', async () => {
        await createDefaultTradingPlan(USER_ID);
        expectCheckUnderLock();
        expect(transactionSteps(fake.queries)).toEqual([
            TransactionStep.Begin,
            TransactionStep.Commit,
        ]);
    });

    it('turns the standard names a Dutch reader saves back into English', async () => {
        request.headers = new Headers({ [LOCALE_HEADER]: Locale.Dutch });
        const { config, name } = shownPlan(
            textIn(Locale.Dutch, 'tradeChecklist'),
            { config: DEFAULT_PLAN, name: 'My trading plan' },
        );
        expect(name).toBe('Mijn tradingplan');

        await expect(
            updateTradingPlan({ config, name, planId: PLAN_ID }, USER_ID),
        ).rejects.toThrow('NEXT_REDIRECT');

        const [update] = fake.queries;
        expect(update?.params).toContain('My trading plan');
        expect(update?.params).toContain(JSON.stringify(DEFAULT_PLAN));
    });

    it('writes nothing when the user already has a plan', async () => {
        fake.respond = (query) =>
            (readTable(query) ?? '').endsWith('trading_plan')
                ? [{ id: PLAN_ID }]
                : [];
        await createDefaultTradingPlan(USER_ID);
        expect(inserts()).toHaveLength(0);
        expect(refresh).toHaveBeenCalledOnce();
    });
});

describe('mutating trading actions refresh the router', () => {
    beforeEach(() => {
        fake.queries.length = 0;
        fake.respond = (query) =>
            query.text.includes(' returning ')
                ? [{ id: ASSESSMENT_ID }]
                : withPlans([{ id: PLAN_ID }])(query);
        refresh.mockClear();
    });

    it.each([
        {
            call: () => setActiveTradingPlan({ planId: PLAN_ID }, USER_ID),
            name: 'setActiveTradingPlan',
        },
        {
            call: () => reorderTradingPlans({ orderedIds: [PLAN_ID] }, USER_ID),
            name: 'reorderTradingPlans',
        },
        {
            call: () => deleteAssessment({ id: ASSESSMENT_ID }, USER_ID),
            name: 'deleteAssessment',
        },
        {
            call: () => deleteAllAssessments(USER_ID),
            name: 'deleteAllAssessments',
        },
        {
            call: () => deletePrep({ date: '2026-10-15' }, USER_ID),
            name: 'deletePrep',
        },
        {
            call: () =>
                savePrep(
                    {
                        checks: {
                            accountRiskReset: true,
                            economicEventsChecked: true,
                            htfBiasConfirmed: false,
                            journalReviewed: false,
                            keyLevelsMarked: true,
                            mentalCheckIn: true,
                            setupPlanWritten: false,
                        },
                        date: dateKey(new Date()),
                        notes: null,
                        planId: PLAN_ID,
                    },
                    USER_ID,
                ),
            name: 'savePrep',
        },
        {
            call: () =>
                recordAssessmentOutcome(
                    {
                        actualRiskTaken: null,
                        executionDeviations: null,
                        followedPlan: true,
                        id: ASSESSMENT_ID,
                        notes: null,
                        outcome: 'win',
                        outcomeR: 2,
                    },
                    USER_ID,
                ),
            name: 'recordAssessmentOutcome',
        },
    ])('$name calls refresh once after writing', async ({ call }) => {
        await call();
        expect(fake.queries.length).toBeGreaterThan(0);
        expect(refresh).toHaveBeenCalledOnce();
    });
});

it('refuses the preparation of another day than today', async () => {
    fake.queries.length = 0;
    await expect(
        savePrep(
            {
                checks: {
                    accountRiskReset: true,
                    economicEventsChecked: true,
                    htfBiasConfirmed: true,
                    journalReviewed: true,
                    keyLevelsMarked: true,
                    mentalCheckIn: true,
                    setupPlanWritten: true,
                },
                date: '2026-10-15',
                notes: null,
                planId: PLAN_ID,
            },
            USER_ID,
        ),
    ).rejects.toThrow('today');
    expect(fake.queries).toEqual([]);
});

describe('the result of a trade', () => {
    it.each([
        { outcome: 'loss', outcomeR: 2, reason: 'a loss that gained' },
        { outcome: 'win', outcomeR: -1, reason: 'a win that lost' },
        {
            actualRiskTaken: -50,
            outcome: 'loss',
            outcomeR: -1,
            reason: 'a negative risk',
        },
    ] as const)('refuses $reason', async ({ reason: _, ...result }) => {
        fake.queries = [];
        await expect(
            recordAssessmentOutcome(
                {
                    actualRiskTaken: null,
                    executionDeviations: null,
                    followedPlan: null,
                    id: ASSESSMENT_ID,
                    notes: null,
                    ...result,
                },
                USER_ID,
            ),
        ).rejects.toThrow();
        expect(fake.queries).toEqual([]);
    });
});

describe('a page whose login is over', () => {
    const plan = { planId: PLAN_ID };
    const checks = {
        accountRiskReset: true,
        economicEventsChecked: true,
        htfBiasConfirmed: true,
        journalReviewed: true,
        keyLevelsMarked: true,
        mentalCheckIn: true,
        setupPlanWritten: true,
    };
    const { answers, planSnapshot, result } = assessment();
    const ACTIONS = {
        cloneTradingPlan: () => cloneTradingPlan(plan, USER_ID),
        createDefaultTradingPlan: () => createDefaultTradingPlan(USER_ID),
        createTradingPlan: () => createTradingPlan({ name: 'Winter' }, USER_ID),
        deleteAllAssessments: () => deleteAllAssessments(USER_ID),
        deleteAssessment: () =>
            deleteAssessment({ id: ASSESSMENT_ID }, USER_ID),
        deletePrep: () => deletePrep({ date: '2026-10-15' }, USER_ID),
        deleteTradingPlan: () => deleteTradingPlan(plan, USER_ID),
        recordAssessmentOutcome: () =>
            recordAssessmentOutcome(
                {
                    actualRiskTaken: null,
                    executionDeviations: null,
                    followedPlan: true,
                    id: ASSESSMENT_ID,
                    notes: 'Typed for ten minutes',
                    outcome: 'win',
                    outcomeR: 2,
                },
                USER_ID,
            ),
        reorderTradingPlans: () =>
            reorderTradingPlans({ orderedIds: [PLAN_ID] }, USER_ID),
        saveAssessment: () =>
            saveAssessment(
                { answers, planId: PLAN_ID, planSnapshot, result },
                USER_ID,
            ),
        savePrep: () =>
            savePrep(
                {
                    checks,
                    date: dateKey(new Date()),
                    notes: 'Typed for ten minutes',
                    planId: PLAN_ID,
                },
                USER_ID,
            ),
        setActiveTradingPlan: () => setActiveTradingPlan(plan, USER_ID),
        updateTradingPlan: () =>
            updateTradingPlan(
                { ...plan, config: DEFAULT_PLAN, name: 'Winter' },
                USER_ID,
            ),
    };

    beforeEach(() => {
        fake.queries.length = 0;
        refresh.mockClear();
    });

    afterEach(() => {
        login.userId = USER_ID;
    });

    describe.each([
        ['nobody is logged in', null],
        ['somebody else is logged in', 'somebody-else'],
    ])('because %s', (_name, userId) => {
        it.each(Object.entries(ACTIONS))(
            'is told so by %s, which neither navigates nor writes',
            async (_action, call) => {
                login.userId = userId;
                expect(await call()).toBe(ActionRefusal.LoginEnded);
                expect(fake.queries).toEqual([]);
                expect(refresh).not.toHaveBeenCalled();
            },
        );
    });
});
