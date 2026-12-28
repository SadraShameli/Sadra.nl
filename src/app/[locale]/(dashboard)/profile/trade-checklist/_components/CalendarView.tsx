'use client';

import {
    ChevronLeft,
    ChevronRight,
    ListChecks,
    type LucideIcon,
} from 'lucide-react';

import { useFreshPlanDay } from '~/app/[locale]/(dashboard)/profile/_components/overview/useFreshPlanDay';
import { PendingPage, useIsPagePending } from '~/components/PendingPage';
import { Thing, THING_ICON } from '~/components/thingIcons';
import { ToolPanel } from '~/components/ToolPanel';
import { Button } from '~/components/ui/button';
import { EmptyStatePanel } from '~/components/ui/empty-state';
import { SkeletonText } from '~/components/ui/skeleton';
import { useNow } from '~/components/useNow';
import { Link } from '~/lib/i18n/navigation';
import { useText } from '~/lib/i18n/useText';
import { routes } from '~/lib/site/routes';
import {
    type CalendarSummary,
    monthOf,
    tradeTotals,
} from '~/lib/trading/analytics';
import { cn } from '~/lib/utilities';

import { CalendarHeatmap } from './calendar/CalendarHeatmap';
import { DayOfWeekChart } from './calendar/DayOfWeekChart';
import { StreaksPanel } from './calendar/StreaksPanel';

interface CalendarViewProperties {
    readonly month: string;
    readonly summary: CalendarSummary;
    readonly today: string;
}

const PENDING_SUMMARY: CalendarSummary = {
    firstMonth: '',
    hasOutcomes: false,
    hasTrades: false,
    streaks: { bestLoss: 0, bestWin: 0, currentLoss: 0, currentWin: 0 },
    tradingDays: 0,
    weekdays: [],
    weeks: [],
};

export function CalendarView({
    month,
    summary: {
        firstMonth,
        hasOutcomes,
        hasTrades,
        streaks,
        tradingDays,
        weekdays,
        weeks,
    },
    today,
}: CalendarViewProperties) {
    const { format, t } = useText('tradeChecklist');
    const isPending = useIsPagePending();
    useFreshPlanDay(useNow(), isPending ? undefined : today);
    const totals = tradeTotals(weeks.map((week) => week.totals));
    const thisMonth = monthOf(today);

    if (!isPending && !hasTrades) {
        return (
            <EmptyStatePanel
                action={
                    <Button asChild>
                        <Link href={routes.tradeChecklist.index}>
                            <ListChecks data-icon="inline-start" />
                            {t('shared.runChecklist')}
                        </Link>
                    </Button>
                }
                description={t('calendar.emptyDescription')}
                icon={THING_ICON[Thing.Trade]}
                title={t('shared.noAssessmentsYet')}
            />
        );
    }

    return (
        <div
            className={cn(
                'app-trade-checklist__calendar-view',
                'flex flex-col gap-6',
            )}
        >
            <ToolPanel
                actions={
                    <>
                        {month !== thisMonth && (
                            <Button asChild variant="outline">
                                <Link
                                    href={routes.tradeChecklist.calendar}
                                    scroll={false}
                                >
                                    {t('calendar.today')}
                                </Link>
                            </Button>
                        )}
                        <MonthArrow
                            icon={ChevronLeft}
                            label={t('calendar.previousMonth')}
                            month={
                                month > firstMonth
                                    ? shiftMonth(month, -1)
                                    : null
                            }
                        />
                        <MonthArrow
                            icon={ChevronRight}
                            label={t('calendar.nextMonth')}
                            month={
                                month < thisMonth ? shiftMonth(month, 1) : null
                            }
                        />
                    </>
                }
                description={
                    isPending ? (
                        <SkeletonText className="w-32" />
                    ) : totals.total === 0 ? (
                        t('calendar.emptyMonth')
                    ) : (
                        [
                            t('calendar.tradeCount', { count: totals.total }),
                            ...(totals.withR > 0
                                ? [
                                      t('calendar.monthResult', {
                                          result: format.r(totals.rSum, 1),
                                      }),
                                  ]
                                : []),
                        ].join(' · ')
                    )
                }
                title={
                    isPending ? (
                        <SkeletonText className="w-28" />
                    ) : (
                        format.monthTitle(month)
                    )
                }
            >
                <CalendarHeatmap today={today} weeks={weeks} />
            </ToolPanel>

            {(isPending || hasOutcomes) && (
                <>
                    <StreaksPanel streaks={streaks} tradingDays={tradingDays} />
                    <ToolPanel title={t('calendar.dayOfWeekTitle')}>
                        <DayOfWeekChart weekdays={weekdays} />
                    </ToolPanel>
                </>
            )}
        </div>
    );
}

export function PendingCalendar() {
    return (
        <PendingPage>
            <CalendarView month="" summary={PENDING_SUMMARY} today="" />
        </PendingPage>
    );
}

function MonthArrow({
    icon: Icon,
    label,
    month,
}: {
    readonly icon: LucideIcon;
    readonly label: string;
    readonly month: null | string;
}) {
    return month === null ? (
        <Button
            aria-label={label}
            className="size-10 md:size-9"
            disabled
            size="icon"
            type="button"
            variant="outline"
        >
            <Icon />
        </Button>
    ) : (
        <Button
            asChild
            className="size-10 md:size-9"
            size="icon"
            variant="outline"
        >
            <Link aria-label={label} href={`?month=${month}`} scroll={false}>
                <Icon />
            </Link>
        </Button>
    );
}

function shiftMonth(month: string, delta: number): string {
    const [yString, mString] = month.split('-', 2);
    const y = Number(yString);
    const m = Number(mString);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
