import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => ({
    records: [] as unknown[],
    trends: [] as unknown[],
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('~/trpc/react', async () => {
    const { trpcDoubleReact } = await import('~tests/stubs/trpcDouble');
    return trpcDoubleReact({
        procedures: {
            lifting: {
                analytics: {
                    e1rmTrend: {
                        query: (input: unknown) => {
                            harness.trends.push(input);
                            return { data: [], isPending: false };
                        },
                    },
                    prTimeline: {
                        query: () => ({
                            data: harness.records,
                            isPending: false,
                        }),
                    },
                },
                settings: {
                    get: { query: () => ({ data: { unitWeight: 'kg' } }) },
                },
                workout: {
                    start: { mutation: () => ({ isPending: false }) },
                },
            },
            queryClient: () => ({}),
        },
    });
});

const { ExerciseProgress } =
    await import('~/app/[locale]/(dashboard)/profile/lifting/_components/ExerciseProgress');

describe('the progress of an exercise', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        harness.records = [];
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('shows one message with a button to start a workout without records', () => {
        act(() =>
            root.render(
                <ExerciseProgress
                    initialTrend={{
                        exerciseId: 'plank',
                        from: new Date(0),
                        to: new Date(0),
                    }}
                />,
            ),
        );
        expect(container.querySelectorAll('[data-slot="empty"]')).toHaveLength(
            1,
        );
        expect(
            [...container.querySelectorAll('button')].map(({ textContent }) =>
                textContent.trim(),
            ),
        ).toEqual(['Start workout']);
    });

    it('asks again for the last 90 days once a new day begins', () => {
        const to = new Date(2026, 11, 24, 23, 57);
        vi.useFakeTimers({ now: new Date(2026, 11, 24, 23, 58) });
        harness.records = [
            {
                achievedAt: to,
                exerciseId: 'bench',
                exerciseName: 'Barbell bench press',
                id: 'record',
                kind: 'e1rm',
                reps: 5,
                weightKg: 100,
            },
        ];
        const initialTrend = {
            exerciseId: 'bench',
            from: new Date(2026, 8, 25, 23, 57),
            to,
        };
        act(() =>
            root.render(<ExerciseProgress initialTrend={initialTrend} />),
        );
        expect(harness.trends.at(-1)).toBe(initialTrend);
        act(() => {
            vi.advanceTimersByTime(5 * 60_000);
        });
        expect(harness.trends.at(-1)).toEqual({
            exerciseId: 'bench',
            from: new Date(2026, 8, 26, 23, 59, 59, 999),
            to: new Date(2026, 11, 25, 23, 59, 59, 999),
        });
    });
});
