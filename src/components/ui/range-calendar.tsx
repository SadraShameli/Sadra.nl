'use client';

import {
    endOfMonth,
    max as latestOf,
    min as earliestOf,
    startOfDay,
    startOfMonth,
    startOfYear,
    subDays,
    subMonths,
} from 'date-fns';
import * as React from 'react';
import type { DateRange } from 'react-day-picker';

import { Button } from '~/components/ui/button';
import { Calendar, type CalendarWeekStart } from '~/components/ui/calendar';
import { DateSpan } from '~/components/ui/date-span';
import { useText } from '~/lib/i18n/useText';

enum QuickRange {
    Last7Days = 'last7Days',
    Last30Days = 'last30Days',
    LastMonth = 'lastMonth',
    ThisMonth = 'thisMonth',
    ThisYear = 'thisYear',
}

export interface RangeCalendarProperties {
    calendarStart?: Date | undefined;
    maxDate?: Date | undefined;
    minDate?: Date | undefined;
    onChange: (range: DateRange | undefined) => void;
    span?: DateSpan;
    value: DateRange | undefined;
    weekStartsOn?: CalendarWeekStart | undefined;
}

const DAYS_IN_WEEK = 7;
const DAYS_IN_LONG_RANGE = 30;

const QUICK_RANGES: readonly QuickRange[] = [
    QuickRange.Last7Days,
    QuickRange.Last30Days,
    QuickRange.ThisMonth,
    QuickRange.LastMonth,
    QuickRange.ThisYear,
];

export function RangeCalendar({
    calendarStart,
    isWide,
    maxDate,
    minDate,
    onChange,
    onQuickChoice,
    span = DateSpan.Any,
    value,
    weekStartsOn,
}: RangeCalendarProperties & {
    readonly isWide: boolean;
    readonly onQuickChoice: (range: DateRange) => void;
}) {
    const { t } = useText('common');
    const [today] = React.useState(() => startOfDay(new Date()));
    const isPast = span === DateSpan.Past;
    const lastDay = isPast ? earliestOf([today, maxDate ?? today]) : maxDate;
    return (
        <div className="flex flex-col md:flex-row">
            {isPast && (
                <div
                    aria-label={t('datePicker.quickChoices')}
                    className="flex flex-wrap gap-1.5 border-b p-3 md:w-40 md:flex-col md:flex-nowrap md:gap-1 md:border-r md:border-b-0"
                    role="group"
                >
                    {QUICK_RANGES.map((quick) => {
                        const range = quickRange(quick, today, {
                            max: lastDay,
                            min: minDate,
                        });
                        return (
                            <Button
                                className="h-10 border border-line-strong px-2.5 font-normal md:h-8 md:justify-start md:border-transparent md:px-3"
                                disabled={range === null}
                                key={quick}
                                onClick={() => {
                                    if (range !== null) onQuickChoice(range);
                                }}
                                size="sm"
                                type="button"
                                variant="ghost"
                            >
                                {t(`datePicker.${quick}`)}
                            </Button>
                        );
                    })}
                </div>
            )}
            <Calendar
                captionLayout={
                    calendarStart === undefined ? 'label' : 'dropdown'
                }
                classNames={{ root: 'w-full md:w-fit' }}
                defaultMonth={firstMonth({
                    calendarStart,
                    isPast,
                    isWide,
                    lastDay,
                    today,
                    value,
                })}
                disabled={[
                    ...(minDate === undefined ? [] : [{ before: minDate }]),
                    ...(lastDay === undefined ? [] : [{ after: lastDay }]),
                ]}
                {...(lastDay !== undefined &&
                    (isPast || calendarStart !== undefined) && {
                        endMonth: lastDay,
                    })}
                key={String(isWide)}
                mode="range"
                numberOfMonths={isWide ? 2 : 1}
                onSelect={onChange}
                selected={value}
                startMonth={calendarStart === undefined ? undefined : minDate}
                weekStartsOn={weekStartsOn}
            />
        </div>
    );
}

function firstMonth({
    calendarStart,
    isPast,
    isWide,
    lastDay,
    today,
    value,
}: {
    readonly calendarStart: Date | undefined;
    readonly isPast: boolean;
    readonly isWide: boolean;
    readonly lastDay: Date | undefined;
    readonly today: Date;
    readonly value: DateRange | undefined;
}): Date {
    if (!isPast) return value?.from ?? calendarStart ?? today;
    const wanted = value?.to ?? value?.from ?? calendarStart ?? today;
    const shown = earliestOf([wanted, lastDay ?? wanted]);
    return isWide ? subMonths(startOfMonth(shown), 1) : shown;
}

function quickRange(
    quick: QuickRange,
    today: Date,
    {
        max,
        min,
    }: { readonly max?: Date | undefined; readonly min?: Date | undefined },
): null | { from: Date; to: Date } {
    const { from, to } = wholeQuickRange(quick, today);
    const start = min === undefined ? from : latestOf([from, min]);
    const end = max === undefined ? to : earliestOf([to, max]);
    return start > end ? null : { from: start, to: end };
}

function wholeQuickRange(
    quick: QuickRange,
    today: Date,
): { from: Date; to: Date } {
    switch (quick) {
        case QuickRange.Last7Days: {
            return { from: subDays(today, DAYS_IN_WEEK - 1), to: today };
        }
        case QuickRange.Last30Days: {
            return { from: subDays(today, DAYS_IN_LONG_RANGE - 1), to: today };
        }
        case QuickRange.LastMonth: {
            const month = startOfMonth(subMonths(today, 1));
            return { from: month, to: startOfDay(endOfMonth(month)) };
        }
        case QuickRange.ThisMonth: {
            return { from: startOfMonth(today), to: today };
        }
        case QuickRange.ThisYear: {
            return { from: startOfYear(today), to: today };
        }
    }
}
