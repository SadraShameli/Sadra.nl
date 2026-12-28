import { useQueryClient } from '@tanstack/react-query';

import { useTRPC } from '~/trpc/react';

export function useMeasurementRefresh(): () => Promise<unknown> {
    const { lifting } = useTRPC();
    const queryClient = useQueryClient();
    return () =>
        Promise.all([
            queryClient.invalidateQueries(lifting.measurement.pathFilter()),
            queryClient.invalidateQueries(lifting.goal.progress.pathFilter()),
        ]);
}
