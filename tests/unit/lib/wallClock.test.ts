import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Locale } from '~/lib/i18n/Locale';
import { localeFormat } from '~/lib/i18n/LocaleFormat';
import { isoDateInZone } from '~/lib/prop-calculator/core/lib/isoDate';
import { dateKey } from '~/lib/trading/analytics';
import { DEFAULT_PLAN } from '~/lib/trading/defaults';
import { planMoment } from '~/lib/trading/planTime';
import { planClock, windowTimes } from '~/lib/trading/planWindows';
import { findCurrentWindow } from '~/lib/trading/scoring';
import { wallClockIn } from '~/lib/wallClock';

const SOURCE_ROOT = path.join(process.cwd(), 'src');
const JOINED_BY_INTL = /\b(?:dateStyle|timeStyle)\b|\.formatRange/u;
const MOMENT = new Date('2026-12-24T14:55:40Z');

describe('the clock of a place', () => {
    it.each([
        ['America/New_York', '2026-12-25T05:00:00Z', '2026-12-25', '00:00'],
        ['America/New_York', '2026-12-25T02:05:00Z', '2026-12-24', '21:05'],
        ['Europe/Amsterdam', '2026-07-01T22:30:00Z', '2026-07-02', '00:30'],
        ['UTC', '2026-01-05T07:08:09Z', '2026-01-05', '07:08'],
    ])('in %s at %s is %s %s', (timeZone, moment, date, time) => {
        expect(wallClockIn(timeZone, new Date(moment))).toEqual({ date, time });
    });
});

describe('dates and times when the browser joins them in another way', () => {
    const { prototype } = Intl.DateTimeFormat;
    const native = Object.getOwnPropertyDescriptor(prototype, 'format');

    beforeEach(() => {
        Object.defineProperty(prototype, 'format', {
            configurable: true,
            get: () => () => '24 Dec 2026 at 9:55\u{202F}AM',
        });
    });

    afterEach(() => {
        if (native) Object.defineProperty(prototype, 'format', native);
    });

    it('stay the same in New York', () => {
        const [first] = DEFAULT_PLAN.windows;
        if (first === undefined) throw new Error('no trading hours');
        expect(planMoment(MOMENT)).toEqual({
            day: '2026-12-24',
            time: '09:55 ET',
        });
        expect(planClock(MOMENT)).toBe('09:55');
        expect(dateKey(MOMENT)).toBe('2026-12-24');
        expect(findCurrentWindow(DEFAULT_PLAN, MOMENT)).toBe(first.id);
        expect(windowTimes(first, '2026-12-24').start.toISOString()).toBe(
            '2026-12-24T14:50:00.000Z',
        );
    });

    it('stay the same for the owner and in the email', () => {
        expect(isoDateInZone(MOMENT, 'Europe/Amsterdam')).toBe('2026-12-24');
        expect(localeFormat(Locale.English).longUtcDateTime(MOMENT)).toBe(
            '24 December 2026 at 14:55',
        );
    });
});

it('lets no file join a date and a time, or a range, through Intl', () => {
    const offenders = readdirSync(SOURCE_ROOT, {
        recursive: true,
        withFileTypes: true,
    })
        .filter((entry) => entry.isFile() && /\.tsx?$/u.test(entry.name))
        .map((entry) => path.join(entry.parentPath, entry.name))
        .filter((file) => JOINED_BY_INTL.test(readFileSync(file, 'utf8')))
        .map((file) => path.relative(SOURCE_ROOT, file));
    expect(offenders).toEqual([]);
});
