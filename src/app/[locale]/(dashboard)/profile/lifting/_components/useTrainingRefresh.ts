import { useQueryClient } from '@tanstack/react-query';

import { useTRPC } from '~/trpc/react';

export function useTrainingRefresh(): () => Promise<unknown> {
    const { lifting } = useTRPC();
    const queryClient = useQueryClient();
    return () =>
        Promise.all([
            queryClient.invalidateQueries({
                ...lifting.workout.getActive.pathFilter(),
                refetchType: 'all',
            }),
            queryClient.invalidateQueries({
                ...lifting.workout.get.pathFilter(),
                refetchType: 'none',
            }),
            queryClient.invalidateQueries(lifting.workout.list.pathFilter()),
            queryClient.invalidateQueries(lifting.analytics.pathFilter()),
            queryClient.invalidateQueries(lifting.goal.progress.pathFilter()),
        ]);
}
