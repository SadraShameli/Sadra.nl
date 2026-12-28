'use client';

import { endOfDay } from 'date-fns';
import { useMemo } from 'react';

import { useNow } from '~/components/useNow';
import { localIsoDate } from '~/lib/localDate';

export function useLoadedNow(loadedAt: Date): Date {
    const today = useToday();
    return useMemo(
        () =>
            today !== undefined && localIsoDate(today) > localIsoDate(loadedAt)
                ? endOfDay(today)
                : loadedAt,
        [loadedAt, today],
    );
}

export function useToday(): Date | undefined {
    const now = useNow();
    const day = now === null ? null : localIsoDate(now);
    return useMemo(() => (day === null ? undefined : new Date()), [day]);
}
