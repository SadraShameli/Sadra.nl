'use client';

import type { DateRange } from 'react-day-picker';

import type { CalendarWeekStart } from '~/components/ui/calendar';

import { DateRangePicker, DateSpan } from '~/components/ui/date-picker';
import { FILTER_CONTROL_CLASS } from '~/components/ui/filter-control';
import { cn } from '~/lib/utilities';

export type FilterDateRangeProperties = {
    align?: 'center' | 'end' | 'start' | undefined;
    calendarStart?: Date | undefined;
    label: string;
    maxDate?: Date | undefined;
    minDate?: Date | undefined;
    onChange: (range: DateRange | undefined) => void;
    placeholder: string;
    span?: DateSpan | undefined;
    value: DateRange | undefined;
    weekStartsOn?: CalendarWeekStart | undefined;
};

export function FilterDateRange({
    align,
    calendarStart,
    label,
    maxDate,
    minDate,
    onChange,
    placeholder,
    span = DateSpan.Past,
    value,
    weekStartsOn,
}: FilterDateRangeProperties) {
    return (
        <DateRangePicker
            align={align}
            aria-label={label}
            calendarStart={calendarStart}
            className={cn(FILTER_CONTROL_CLASS, 'w-auto max-w-full')}
            maxDate={maxDate}
            minDate={minDate}
            onChange={onChange}
            placeholder={placeholder}
            span={span}
            value={value}
            weekStartsOn={weekStartsOn}
        />
    );
}
