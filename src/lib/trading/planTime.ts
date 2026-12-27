import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';

import { PLAN_TIMEZONE } from '~/lib/trading/defaults';
import { wallClockIn } from '~/lib/wallClock';

const PLAN_ZONE_NAME = 'ET';

export function planDateTime(
    format: Pick<LocaleFormat, 'date'>,
    value: Date | string,
): string {
    const { day, time } = planMoment(value);
    return `${format.date(day)}, ${time}`;
}

export function planMoment(value: Date | string): {
    readonly day: string;
    readonly time: string;
} {
    const { date, time } = wallClockIn(PLAN_TIMEZONE, new Date(value));
    return { day: date, time: `${time} ${PLAN_ZONE_NAME}` };
}
