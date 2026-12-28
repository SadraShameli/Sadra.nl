import { hoursToMilliseconds, minutesToMilliseconds } from 'date-fns';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { statStripValue } from '~tests/unit/app/prop-calculator/statStripValue';

import { CalendarView } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/CalendarView';
import { coverPage, uncoverPage } from '~/lib/auth/pageCover';
import {
    calendarSummary,
    type LightAssessment,
} from '~/lib/trading/analytics';

const TODAY = '2026-12-24';

const router = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => router }));

function graded(
    createdAt: string,
    outcome: LightAssessment['outcome'],
    outcomeR: null | number = null,
): LightAssessment {
    return {
        createdAt,
        grade: 'B-',
        id: `${createdAt}-${String(outcome)}`,
        outcome,
        outcomeR,
        planId: 'plan',
        score: 66,
    };
}

const ROWS = [
    graded('2026-12-02T15:00:00Z', 'loss', -1),
    graded('2026-12-02T16:00:00Z', null),
    graded('2026-12-11T15:00:00Z', null),
    graded('2026-12-13T23:30:00Z', 'win', 2),
    graded('2026-11-05T15:00:00Z', 'win', 1),
];

describe('the trade calendar', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.useFakeTimers({ now: new Date(`${TODAY}T17:00:00Z`) });
        router.refresh.mockClear();
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => {
            root.unmount();
        });
        document.body.replaceChildren();
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    function render(
        month: string,
        assessments = ROWS,
        today: string = TODAY,
    ): void {
        act(() => {
            root.render(
                <CalendarView
                    month={month}
                    summary={calendarSummary(assessments, { month, today })}
                    today={today}
                />,
            );
        });
    }

    function day(date: string): Element | null {
        return container.querySelector(`a[href$="date=${CSS.escape(date)}"]`);
    }

    function arrow(name: string): Element | null {
        return container.querySelector(`[aria-label="${CSS.escape(name)}"]`);
    }

    it('names every trade of a day, also the open ones', () => {
        render('2026-12');
        expect(day('2026-12-02')?.textContent).toContain('1 loss, 1 open');
        expect(day('2026-12-02')?.querySelector('.sr-only')?.textContent).toBe(
            '2 Dec 2026: 2 trades, 1 loss, 1 open, -1R, best grade B-',
        );
        expect(day('2026-12-11')?.textContent).toContain('1 open');
        expect(day('2026-12-11')?.textContent).not.toContain('0R');
    });

    it('says on the phone that a day with a result still has an open trade', () => {
        render('2026-12');
        expect(
            day('2026-12-02')?.querySelector('[data-slot="day-open"]')
                ?.textContent,
        ).toBe('1 open');
        expect(
            day('2026-12-11')?.querySelector('[data-slot="day-open"]'),
        ).toBeNull();
    });

    it('keeps a trade of the weekend reachable from its week', () => {
        render('2026-12');
        expect(
            day('2026-12-13')?.querySelector('[aria-hidden]')?.textContent,
        ).toBe('Sun 13');
        expect(container.textContent).toContain('4 trades \u{B7} +1R in total');
    });

    it('marks today', () => {
        render('2026-12');
        expect(
            container.querySelector('[aria-current="date"]')?.textContent,
        ).toBe('24');
    });

    it('stops at the first month with trades and at this month', () => {
        render('2026-12');
        expect(arrow('Next month')?.matches(':disabled')).toBe(true);
        expect(arrow('Previous month')?.getAttribute('href')).toContain(
            'month=2026-11',
        );
        expect(container.textContent).not.toContain('Today');
        render('2026-11');
        expect(arrow('Previous month')?.matches(':disabled')).toBe(true);
        expect(arrow('Next month')?.getAttribute('href')).toContain(
            'month=2026-12',
        );
        expect(container.textContent).toContain('Today');
    });

    it('asks for the new day once it begins in New York', () => {
        render('2026-12');
        act(() => {
            vi.advanceTimersByTime(hoursToMilliseconds(11));
        });
        expect(router.refresh).not.toHaveBeenCalled();
        act(() => {
            vi.advanceTimersByTime(hoursToMilliseconds(1));
        });
        expect(router.refresh).toHaveBeenCalledOnce();
    });

    it('asks again each minute until the server has reached the new day', () => {
        const passMinute = () =>
            act(() => {
                vi.advanceTimersByTime(minutesToMilliseconds(1));
            });
        render('2026-12', ROWS, '2026-12-23');
        expect(router.refresh).toHaveBeenCalledOnce();
        render('2026-12', [...ROWS], '2026-12-23');
        expect(router.refresh).toHaveBeenCalledOnce();
        passMinute();
        expect(router.refresh).toHaveBeenCalledTimes(2);
        render('2026-12');
        passMinute();
        expect(router.refresh).toHaveBeenCalledTimes(2);
    });

    it('leaves a covered page alone and catches up once it is given back', () => {
        coverPage();
        render('2026-12', ROWS, '2026-12-23');
        expect(router.refresh).not.toHaveBeenCalled();
        uncoverPage();
        act(() => {
            vi.advanceTimersByTime(minutesToMilliseconds(1));
        });
        expect(router.refresh).toHaveBeenCalledOnce();
    });

    it('counts the trading days in a row up to the day it is given', () => {
        const rows = [graded('2026-12-23T15:00:00Z', 'win', 1)];
        render('2026-12', rows);
        expect(
            statStripValue(container, 'Days traded in a row')?.textContent,
        ).toBe('1');
        render('2026-12', rows, '2026-12-28');
        expect(
            statStripValue(container, 'Days traded in a row')?.textContent,
        ).toBe('0');
    });

    it('says that a month has no trades', () => {
        render('2026-12', [graded('2026-10-05T15:00:00Z', 'win', 1)]);
        expect(container.textContent).toContain('No trades this month.');
    });

    it('offers the checklist instead of zeros before the first trade', () => {
        render('2026-12', []);
        expect(container.querySelector('a')?.textContent).toBe(
            'Start checklist',
        );
        expect(container.textContent).not.toContain('streak');
    });
});
