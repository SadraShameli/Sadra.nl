import { describe, expect, it, vi } from 'vitest';
import {
    assessment,
    ASSESSMENT_ID,
} from '~tests/unit/app/trade-checklist/assessmentFixture';
import {
    assertUserScopedWhere,
    createFakeDatabase,
    type FakeRow,
} from '~tests/unit/server/fakeDatabase';

import { errorText } from '~/lib/i18n/ErrorText';
import { tradingRouter } from '~/server/api/routers/trading';
import { createCallerFactory, createTRPCRouter } from '~/server/api/trpc';

vi.mock('~/environment', () => ({ environment: { NODE_ENV: 'test' } }));
vi.mock('~/lib/auth/server', () => ({
    auth: { api: { getSession: vi.fn() } },
}));

const USER_ID = 'trader';
const TRADE_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

function caller(rows: FakeRow[], userId: null | string = USER_ID) {
    const { database, queries } = createFakeDatabase(() => rows);
    const session =
        userId === null
            ? null
            : { user: { email: 'trader@x.test', id: userId, role: 'user' } };
    const call = createCallerFactory(
        createTRPCRouter({ trading: tradingRouter }),
    )({ db: database, headers: new Headers(), session: session as never });
    return { call, queries };
}

function storedRow(overrides: FakeRow = {}): FakeRow {
    const row = assessment({ id: ASSESSMENT_ID });
    return {
        answers: row.answers,
        execution_deviations: null,
        plan_snapshot: row.planSnapshot,
        recommendation: row.recommendation,
        result: row.result,
        ...overrides,
    };
}

describe('the details of one trade', () => {
    it('are read for their owner alone', async () => {
        const { call, queries } = caller([storedRow()]);
        const details = await call.trading.assessment({ id: TRADE_ID });
        expect(details.recommendation).toBe(assessment().recommendation);
        expect(details).not.toHaveProperty('hasUnreadableDetails');
        expect(queries).toHaveLength(1);
        for (const query of queries) assertUserScopedWhere(query, USER_ID);
    });

    it('say it when a part cannot be read', async () => {
        const { call } = caller([storedRow({ result: {} })]);
        expect(await call.trading.assessment({ id: TRADE_ID })).toMatchObject({
            hasUnreadableDetails: true,
        });
    });

    it('are refused without a login and for a trade that is not there', async () => {
        const anonymous = caller([storedRow()], null);
        await expect(
            anonymous.call.trading.assessment({ id: TRADE_ID }),
        ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
        expect(anonymous.queries).toEqual([]);
        await expect(
            caller([]).call.trading.assessment({ id: TRADE_ID }),
        ).rejects.toMatchObject({
            code: 'NOT_FOUND',
            message: errorText('trading.tradeNotFound'),
        });
    });
});
