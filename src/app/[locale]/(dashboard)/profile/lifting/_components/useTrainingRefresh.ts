import { useTRPC } from '~/trpc/react';
import { useInvalidate } from '~/trpc/useInvalidate';

export function useTrainingRefresh() {
    const { analytics, goal, routine, workout } = useTRPC().lifting;
    const invalidate = useInvalidate();
    const refreshSets = () =>
        invalidate(
            { ...workout.getActive.pathFilter(), refetchType: 'all' },
            { ...workout.get.pathFilter(), refetchType: 'none' },
            workout.list.pathFilter(),
            analytics.pathFilter(),
            goal.progress.pathFilter(),
        );
    return {
        refreshSets,
        refreshWorkouts: () =>
            Promise.all([
                refreshSets(),
                invalidate(routine.list.pathFilter()),
            ]),
    };
}
