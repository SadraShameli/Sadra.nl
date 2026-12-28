'use client';

import { useLocaleFormat } from '~/lib/i18n/useText';
import { OWNER_TIME_ZONE } from '~/lib/site/ownerTimeZone';
import { wallClockIn } from '~/lib/wallClock';

import { useIsClient } from './useIsClient';

export function useDisplayDate() {
    const { date } = useLocaleFormat();
    return useIsClient() ? date : inOwnerZone(date);
}

export function useDisplayDateTime() {
    const { dateTime } = useLocaleFormat();
    return useIsClient() ? dateTime : inOwnerZone(dateTime);
}

function inOwnerZone(write: (value: Date | string) => string) {
    return (value: Date | string): string => {
        const { date, time } = wallClockIn(OWNER_TIME_ZONE, new Date(value));
        return write(`${date}T${time}`);
    };
}
