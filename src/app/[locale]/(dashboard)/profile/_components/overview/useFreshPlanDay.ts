'use client';

import { useEffect } from 'react';

import { isPageCovered } from '~/lib/auth/pageCover';
import { useRouter } from '~/lib/i18n/navigation';
import { dateKey } from '~/lib/trading/analytics';

export function useFreshPlanDay(
    now: Date | null,
    shownDay: string | undefined,
): void {
    const router = useRouter();
    const minute = now?.getTime();
    const isStale =
        now !== null && shownDay !== undefined && shownDay !== dateKey(now);
    useEffect(() => {
        if (isStale && navigator.onLine && !isPageCovered()) router.refresh();
    }, [isStale, minute, router]);
}
