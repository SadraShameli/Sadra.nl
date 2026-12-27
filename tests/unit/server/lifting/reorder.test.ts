import { beforeEach, describe, expect, it, vi } from 'vitest';

import { liftingRoutineRouter } from '~/server/api/routers/lifting/routine';
import { liftingWorkoutRouter } from '~/server/api/routers/lifting/workout';
import { createCallerFactory, createTRPCRouter } from '~/server/api/trpc';

import {
    assertUserScopedWhere,
    createFakeDatabase,
    type FakeRow,
    type IssuedQuery,
    readTable,
    TransactionStep,
    transactionSteps,
    writeTable,
} from '~tests/unit/server/fakeDatabase';

vi.mock('~/environment', () => ({ environment: { NODE_ENV: 'test' } }));
vi.mock('~/server/db', async () => {
    const schema = await import('~/server/db/schemas/lifting');
    return { db: {}, ...schema };
});
vi.mock('~/lib/auth/server', () => ({
    auth: { api: { getSession: vi.fn() } },
}));
vi.mock('~/lib/email', () => ({}));
vi.mock('~/lib/notify', () => ({ scheduleFanOut: vi.fn() }));

const USER_ID = 'lifting-user';
const WORKOUT_ID = '00000000-0000-4000-8000-000000000301';
const FIRST_ID = '00000000-0000-4000-8000-000000000302';
const SECOND_ID = '00000000-0000-4000-8000-000000000303';
const ORDERED_IDS = [SECOND_ID, FIRST_ID];
const WHOLE_NUMBERS = /case when .* then \$\d+::integer when .* end/u;

const stored = { workouts: [] as FakeRow[] };

function callerWithQueries() {
    const { database, queries } = createFakeDatabase((query) =>
        readTable(query) === 'sadranl_lifting_workout' ? stored.workouts : [],
    );
    const caller = createCallerFactory(
        createTRPCRouter({
            routine: liftingRoutineRouter,
            workout: liftingWorkoutRouter,
        }),
    )({
        db: database,
        headers: new Headers(),
        session: { user: { id: USER_ID, role: 'user' } } as never,
    });
    return { caller, queries };
}

function writesOf(queries: readonly IssuedQuery[]): readonly IssuedQuery[] {
    return queries.filter((query) => writeTable(query) !== null);
}

beforeEach(() => {
    stored.workouts = [
        {
            bodyweight_kg: null,
            created_at: '2026-10-01T09:00:00.000Z',
            ended_at: null,
            id: WORKOUT_ID,
            user_id: USER_ID,
        },
    ];
});

it('saves the order of the routines as whole numbers for the user only', async () => {
    const { caller, queries } = callerWithQueries();
    await caller.routine.reorder({ orderedIds: ORDERED_IDS });
    const [update] = queries;
    if (!update) throw new Error('no update issued');
    expect(queries).toHaveLength(1);
    expect(update.text).toMatch(WHOLE_NUMBERS);
    expect(update.params.slice(0, 4)).toEqual([FIRST_ID, 1, SECOND_ID, 0]);
    assertUserScopedWhere(update, USER_ID);
});

describe('the order of the exercises in a workout', () => {
    it('is moved aside first and then saved, in one transaction', async () => {
        const { caller, queries } = callerWithQueries();
        await caller.workout.reorderExercises({
            orderedIds: ORDERED_IDS,
            workoutId: WORKOUT_ID,
        });
        const [aside, saved, ...others] = writesOf(queries);
        if (!aside || !saved) throw new Error('the order was not saved');
        expect(others).toEqual([]);
        expect(aside.text).toMatch(WHOLE_NUMBERS);
        expect(aside.params.slice(0, 4)).toEqual([
            FIRST_ID,
            -2,
            SECOND_ID,
            -1,
        ]);
        expect(saved.text).toContain(
            'set "order" = -"sadranl_lifting_workout_exercise"."order"',
        );
        for (const write of [aside, saved]) {
            assertUserScopedWhere(write, USER_ID);
            expect(write.params).toContain(WORKOUT_ID);
        }
        expect(transactionSteps(queries)).toEqual([
            TransactionStep.Begin,
            TransactionStep.Commit,
        ]);
    });

    it('stays as it is in a workout of somebody else', async () => {
        stored.workouts = [];
        const { caller, queries } = callerWithQueries();
        await expect(
            caller.workout.reorderExercises({
                orderedIds: ORDERED_IDS,
                workoutId: WORKOUT_ID,
            }),
        ).rejects.toMatchObject({ code: 'NOT_FOUND' });
        expect(writesOf(queries)).toEqual([]);
    });
});
