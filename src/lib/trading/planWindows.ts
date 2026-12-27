import type { TimeWindow } from './types';

import { wallClockIn } from '~/lib/wallClock';

import { dateKey, dayOfWeek } from './analytics';
import { PLAN_TIMEZONE } from './defaults';

const MS_PER_DAY = 86_400_000;
const DAYS_AHEAD = 7;
const SUNDAY = 0;
const SATURDAY = 6;

export interface WindowTimes {
    readonly end: Date;
    readonly start: Date;
    readonly window: TimeWindow;
}

interface WindowMoment extends WindowTimes {
    readonly isOpen: boolean;
}

export function planClock(moment: Date): string {
    return wallClockIn(PLAN_TIMEZONE, moment).time;
}

export function windowAt(
    windows: readonly TimeWindow[],
    now: Date,
): null | WindowMoment {
    const clock = planClock(now);
    for (let ahead = 0; ahead <= DAYS_AHEAD; ahead += 1) {
        const day = dayAfter(dateKey(now), ahead);
        if (isWeekend(day)) continue;
        const [first] = windows
            .filter((window) => ahead > 0 || clock <= window.end)
            .toSorted((a, b) => a.start.localeCompare(b.start));
        if (first === undefined) continue;
        return {
            ...windowTimes(first, day),
            isOpen: ahead === 0 && clock >= first.start,
        };
    }
    return null;
}

export function windowTimes(window: TimeWindow, day: string): WindowTimes {
    return {
        end: planInstant(day, window.end),
        start: planInstant(day, window.start),
        window,
    };
}

function dayAfter(day: string, count: number): string {
    return new Date(Date.parse(day) + count * MS_PER_DAY)
        .toISOString()
        .slice(0, 10);
}

function isWeekend(day: string): boolean {
    const weekday = dayOfWeek(day, 'UTC');
    return weekday === SUNDAY || weekday === SATURDAY;
}

function planInstant(day: string, clock: string): Date {
    const wall = Date.parse(`${day}T${clock}:00Z`);
    const estimate = wall - planOffset(wall);
    return new Date(wall - planOffset(estimate));
}

function planOffset(instant: number): number {
    const { date, time } = wallClockIn(PLAN_TIMEZONE, new Date(instant));
    return Date.parse(`${date}T${time}Z`) - instant;
}
