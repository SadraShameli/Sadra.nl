'use client';

import { useIsMutating } from '@tanstack/react-query';

import { WORKOUT_LOG_SCOPE } from '~/app/[locale]/(dashboard)/profile/lifting/_components/log/workoutLogScope';
import { useWarnBeforeUnload } from '~/components/useWarnBeforeUnload';

export function UnsentSetsWarning() {
    const unsentCount = useIsMutating({
        predicate: ({ options }) => options.scope?.id === WORKOUT_LOG_SCOPE.id,
    });
    useWarnBeforeUnload(unsentCount > 0);
    return null;
}
