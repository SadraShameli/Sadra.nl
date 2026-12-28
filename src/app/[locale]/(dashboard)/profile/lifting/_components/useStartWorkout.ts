import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { usePathname, useRouter } from '~/lib/i18n/navigation';
import { useText } from '~/lib/i18n/useText';
import { routes } from '~/lib/site/routes';
import { useTRPC } from '~/trpc/react';

import { WORKOUT_LOG_SCOPE } from './log/workoutLogScope';

export function useStartWorkout() {
    const { t } = useText('lifting');
    const { lifting } = useTRPC();
    const router = useRouter();
    const isOnLog = usePathname() === routes.lifting.log;
    const queryClient = useQueryClient();
    return useMutation(
        lifting.workout.start.mutationOptions({
            onError: (error) => toast.error(error.message),
            onSuccess: ({ resumed }, { routineId }) => {
                if (resumed && routineId !== undefined)
                    toast.info(t('log.stillOpen'));
                if (!isOnLog) router.push(routes.lifting.log);
                return Promise.all(
                    [
                        lifting.workout.pathFilter(),
                        lifting.analytics.pathFilter(),
                        lifting.routine.list.pathFilter(),
                    ].map((filter) =>
                        queryClient.invalidateQueries({
                            ...filter,
                            refetchType: isOnLog ? 'active' : 'none',
                        }),
                    ),
                );
            },
            scope: WORKOUT_LOG_SCOPE,
        }),
    );
}
