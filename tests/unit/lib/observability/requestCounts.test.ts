import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    clearOldCounts,
    isStillWithin,
    secondsUntilReset,
} from '~/lib/observability/requestCounts';

import type { FakeRow, IssuedQuery } from '~tests/unit/server/fakeDatabase';

const state = vi.hoisted(() => ({
    queries: [] as IssuedQuery[],
    rows: [] as FakeRow[],
}));

vi.mock('~/server/db', async () => {
    const { rateLimitBucket } =
        await import('~/server/db/schemas/observability');
    const { createFakeDatabase } = await import('~tests/unit/server/fakeDatabase');
    const { database } = createFakeDatabase((query) => {
        state.queries.push(query);
        return state.rows;
    });
    return { db: database, rateLimitBucket };
});

const NOW = new Date('2027-01-01T06:00:00Z');
const LIMIT = { bucket: 'auth-mail-one-day', key: 'abc', max: 5, windowMs: 1 };

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    state.queries.length = 0;
    state.rows.length = 0;
});

afterEach(() => {
    vi.useRealTimers();
});

describe('counts of requests', () => {
    it.each([
        [undefined, true],
        [5, true],
        [6, false],
    ])('reads %s without counting', async (count, isWithin) => {
        if (count !== undefined) {
            state.rows.push({ count, reset_at: '2027-01-01T07:00:00Z' });
        }
        await expect(isStillWithin(LIMIT)).resolves.toBe(isWithin);
        expect(state.queries.map(({ text }) => text.slice(0, 6))).toEqual([
            'select',
        ]);
    });

    it('says how long is really left', async () => {
        await expect(secondsUntilReset(LIMIT)).resolves.toBe(1);
        state.rows.push({ count: 6, reset_at: '2027-01-01T06:01:30Z' });
        await expect(secondsUntilReset(LIMIT)).resolves.toBe(90);
    });

    it('removes only what has ended', async () => {
        await clearOldCounts();
        const [query] = state.queries;
        expect(query?.text).toMatch(
            /^delete from "sadranl_rate_limit_bucket" where "[^=]*"reset_at" <= \$1$/u,
        );
        expect(query?.params).toEqual([NOW.toISOString()]);
    });
});
