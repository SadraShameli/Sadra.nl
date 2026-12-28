'use client';

import { CalendarIcon } from 'lucide-react';
import * as React from 'react';

import { Button } from '~/components/ui/button';
import type { CalendarWeekStart } from '~/components/ui/calendar';
import { loadRangeCalendar, warmUp } from '~/components/ui/calendarParts';
import { FIELD_SURFACE_CLASS } from '~/components/ui/field-surface';
import { IsoDatePicker } from '~/components/ui/iso-date-picker';
import {
    CALENDAR_POPOVER_CLASS,
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '~/components/ui/popover';
import type { RangeCalendarProperties } from '~/components/ui/range-calendar';
import {
    Sheet,
    SheetContent,
    SheetSide,
    SheetTitle,
} from '~/components/ui/sheet';
import { spokenName } from '~/components/ui/spokenName';
import { useDoesMediaMatch } from '~/components/useDoesMediaMatch';
import { useIsClient } from '~/components/useIsClient';
import { useLateWindow } from '~/components/useLateWindow';
import { useOnLeave } from '~/components/useOnLeave';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { useText } from '~/lib/i18n/useText';
import { localIsoDate, parseLocalDate } from '~/lib/localDate';
import { cn } from '~/lib/utilities';

interface DatePickerProperties {
    align?: 'center' | 'end' | 'start';
    'aria-describedby'?: string | undefined;
    'aria-invalid'?: boolean;
    className?: string;
    disabled?: boolean;
    id?: string;
    maxDate?: Date | undefined;
    minDate?: Date;
    onChange: (date: Date | undefined) => void;
    placeholder?: string;
    value: Date | undefined;
    weekStartsOn?: CalendarWeekStart;
}

interface DateRangePickerProperties extends RangeCalendarProperties {
    align?: 'center' | 'end' | 'start' | undefined;
    'aria-label'?: string;
    className?: string;
    disabled?: boolean;
    id?: string;
    placeholder?: string;
}

const WIDE_SCREEN = '(width >= 768px)';

void warmUp(loadRangeCalendar);

export { DateSpan } from '~/components/ui/date-span';

export function DatePicker({
    maxDate,
    minDate,
    onChange,
    placeholder,
    value,
    ...properties
}: DatePickerProperties) {
    const isClient = useIsClient();
    const isHeldBack = value !== undefined && !isClient;
    const [unread, setUnread] = React.useState<null | string>(null);
    const min = minDate && localIsoDate(minDate);
    const max = maxDate && localIsoDate(maxDate);
    return (
        <IsoDatePicker
            {...properties}
            max={max}
            min={min}
            onBlur={() => setUnread(null)}
            onChange={(text) => {
                const date = parseLocalDate(text);
                const isAllowed =
                    text === '' ||
                    (date !== undefined &&
                        (min === undefined || text >= min) &&
                        (max === undefined || text <= max));
                setUnread(isAllowed ? null : text);
                if (isAllowed) onChange(date);
            }}
            placeholder={isHeldBack ? '' : placeholder}
            value={
                unread ?? (value && isClient ? localIsoDate(value) : undefined)
            }
        />
    );
}

export function DateRangePicker({
    align = 'start',
    'aria-label': ariaLabel,
    className,
    disabled,
    id,
    onChange,
    placeholder,
    value,
    ...calendar
}: DateRangePickerProperties) {
    const { format, t } = useText('common');
    const isClient = useIsClient();
    const isWide = useDoesMediaMatch(WIDE_SCREEN);
    const [isOpen, setIsOpen] = React.useState(false);
    useOnLeave(() => setIsOpen(false));
    const { Part: RangeCalendar } = useLateWindow(
        loadRangeCalendar,
        isOpen,
        setIsOpen,
        false,
    );
    const isShown = isOpen && RangeCalendar !== null;
    const chosen =
        value?.from && isClient
            ? formatRange(format, value.from, value.to)
            : undefined;
    const shown = value?.from
        ? chosen
        : (placeholder ?? t('datePicker.pickRange'));
    const pickCalendar = RangeCalendar !== null && (
        <RangeCalendar
            {...calendar}
            isWide={isWide}
            onChange={onChange}
            onQuickChoice={(range) => {
                onChange(range);
                setIsOpen(false);
            }}
            value={value}
        />
    );
    return (
        <Popover onOpenChange={setIsOpen} open={isShown && isWide}>
            <PopoverTrigger asChild>
                <Button
                    aria-label={ariaLabel && spokenName(ariaLabel, shown)}
                    className={cn(
                        'h-10 justify-between gap-2 px-3 text-left font-normal text-ink has-[>svg]:px-3 md:h-9',
                        FIELD_SURFACE_CLASS,
                        className,
                    )}
                    disabled={disabled}
                    id={id}
                    type="button"
                    variant={null}
                >
                    <span className="min-w-0 truncate">{shown}</span>
                    <CalendarIcon className="size-4 text-muted-foreground" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align={align}
                aria-label={ariaLabel ?? t('datePicker.pickRange')}
                className={CALENDAR_POPOVER_CLASS}
            >
                {pickCalendar}
            </PopoverContent>
            <Sheet onOpenChange={setIsOpen} open={isShown && !isWide}>
                <SheetContent
                    aria-describedby={undefined}
                    className="max-h-[calc(100dvh-4rem)] gap-0 overflow-y-auto rounded-t-xl"
                    side={SheetSide.Bottom}
                >
                    <SheetTitle className="px-4 pt-4 text-base">
                        {ariaLabel ?? t('datePicker.pickRange')}
                    </SheetTitle>
                    {pickCalendar}
                </SheetContent>
            </Sheet>
        </Popover>
    );
}

function formatRange(
    format: LocaleFormat,
    from: Date,
    to: Date | undefined,
): string {
    return to ? format.dateRange(from, to) : format.date(from);
}
