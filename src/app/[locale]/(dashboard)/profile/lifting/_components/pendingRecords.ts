import type { RouterOutputs } from '~/trpc/react';

type Enrollment =
    RouterOutputs['lifting']['program']['listMine']['enrollments'][number];
type Workout = RouterOutputs['lifting']['workout']['get'];
type WorkoutExercise = Workout['exercises'][number];
type WorkoutSet = WorkoutExercise['sets'][number];

const UNKNOWN_DATE = new Date(0);
const PENDING_SET_ORDERS = [1, 2, 3];

export const PENDING_ENROLLMENT: Enrollment = {
    currentDay: 1,
    currentWeek: 1,
    id: '',
    oneRepMaxes: {},
    programId: '',
    startDate: '2026-01-01',
    status: 'active',
};

export const PENDING_SETTINGS: RouterOutputs['lifting']['settings']['get'] = {
    availablePlatesKg: [20, 15, 10, 5, 2.5, 1.25],
    barWeightKg: 20,
    defaultRestSeconds: 120,
    unitDistance: 'm',
    unitLength: 'cm',
    unitWeight: 'kg',
    weekStart: 'mon',
};

export const PENDING_WORKOUT: Workout = {
    bodyweightKg: null,
    endedAt: UNKNOWN_DATE,
    exercises: [
        {
            exercise: {
                defaultRestSeconds: null,
                equipment: 'barbell',
                isCustom: false,
                name: '',
                slug: '',
            },
            id: '',
            sets: PENDING_SET_ORDERS.map((order) => pendingSet(order)),
        },
    ],
    id: '',
    name: null,
    notes: null,
    startedAt: UNKNOWN_DATE,
};

export const PENDING_ROUTINES: RouterOutputs['lifting']['routine']['list'] = [
    pendingRoutine('Push day', [
        'barbell-bench-press',
        'overhead-press',
        'incline-dumbbell-bench-press',
        'dumbbell-lateral-raise',
        'tricep-pushdown',
    ]),
    pendingRoutine('Pull day', [
        'barbell-row',
        'pull-up',
        'seated-cable-row',
        'face-pull',
        'barbell-curl',
    ]),
    pendingRoutine('Leg day', [
        'barbell-back-squat',
        'romanian-deadlift',
        'leg-press',
        'standing-calf-raise',
        'hanging-leg-raise',
    ]),
];

function pendingRoutine(
    name: string,
    slugs: readonly string[],
): RouterOutputs['lifting']['routine']['list'][number] {
    return {
        blocks: slugs.map((exerciseSlug) => ({ exerciseSlug, sets: 3 })),
        id: name,
        lastStartedAt: UNKNOWN_DATE,
        name,
    };
}

function pendingSet(order: number): WorkoutSet {
    return {
        completedAt: null,
        distanceM: null,
        durationS: null,
        id: `pending-${order}`,
        isPr: false,
        notes: null,
        order,
        reps: 0,
        rir: null,
        rpe: null,
        tempo: null,
        type: 'working',
        weightKg: 0,
    };
}
