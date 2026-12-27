'use client';

import {
    ChevronDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
} from 'lucide-react';
import { useLocale } from 'next-intl';
import * as React from 'react';
import {
    type DayButton,
    DayPicker,
    getDefaultClassNames,
    labelDayButton,
} from 'react-day-picker';
import { enUS } from 'react-day-picker/locale/en-US';
import { nl } from 'react-day-picker/locale/nl';

import { Button, buttonVariants } from '~/components/ui/button';
import { Locale } from '~/lib/i18n/Locale';
import { localIsoDate } from '~/lib/localDate';
import { cn } from '~/lib/utilities';

const DAY_PICKER_LOCALES = { [Locale.Dutch]: nl, [Locale.English]: enUS };

export type CalendarWeekStart = React.ComponentProps<
    typeof DayPicker
>['weekStartsOn'];

const MONDAY = 1;
const ORDINAL_ENDING = /(?<=\d)(?:st|nd|rd|th)\b/u;

function Calendar({
    buttonVariant = 'outline',
    captionLayout = 'label',
    className,
    classNames,
    components,
    formatters,
    labels,
    showOutsideDays = false,
    weekStartsOn = MONDAY,
    ...properties
}: React.ComponentProps<typeof DayPicker> & {
    buttonVariant?: React.ComponentProps<typeof Button>['variant'];
}) {
    const defaultClassNames = getDefaultClassNames();
    const locale = useLocale();
    const dropdownMonth = new Intl.DateTimeFormat(locale, { month: 'short' });

    return (
        <DayPicker
            captionLayout={captionLayout}
            className={cn(
                'group/calendar bg-background p-3 [--cell-size:--spacing(10)] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent md:[--cell-size:--spacing(8)]',
                String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
                String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
                className,
            )}
            classNames={{
                button_next: cn(
                    buttonVariants({ variant: buttonVariant }),
                    'size-(--cell-size) rounded-md p-0 select-none aria-disabled:opacity-50',
                    defaultClassNames.button_next,
                ),
                button_previous: cn(
                    buttonVariants({ variant: buttonVariant }),
                    'size-(--cell-size) rounded-md p-0 select-none aria-disabled:opacity-50',
                    defaultClassNames.button_previous,
                ),
                caption_label: cn(
                    'font-medium select-none',
                    captionLayout === 'label'
                        ? 'text-sm'
                        : 'flex h-8 items-center gap-1 rounded-md pr-1 pl-2 text-sm [&>svg]:size-3.5 [&>svg]:text-muted-foreground',
                    defaultClassNames.caption_label,
                ),
                day: cn(
                    'group/day relative aspect-square size-full p-0 text-center select-none [&:last-child[data-selected=true]_button]:rounded-r-md',
                    properties.showWeekNumber
                        ? '[&:nth-child(2)[data-selected=true]_button]:rounded-l-md'
                        : '[&:first-child[data-selected=true]_button]:rounded-l-md',
                    defaultClassNames.day,
                ),
                disabled: cn(
                    'text-muted-foreground opacity-50',
                    defaultClassNames.disabled,
                ),
                dropdown: cn(
                    'absolute inset-0 bg-popover opacity-0',
                    defaultClassNames.dropdown,
                ),
                dropdown_root: cn(
                    'relative rounded-md border border-input shadow-xs has-focus:border-ring has-focus:ring-[3px] has-focus:ring-ring/50',
                    defaultClassNames.dropdown_root,
                ),
                dropdowns: cn(
                    'flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium',
                    defaultClassNames.dropdowns,
                ),
                hidden: cn('invisible', defaultClassNames.hidden),
                month: cn(
                    'flex w-full flex-col gap-4',
                    defaultClassNames.month,
                ),
                month_caption: cn(
                    'flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)',
                    defaultClassNames.month_caption,
                ),
                month_grid: 'w-full border-collapse',
                months: cn(
                    'relative flex flex-col gap-4 md:flex-row',
                    defaultClassNames.months,
                ),
                nav: cn(
                    'absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1',
                    defaultClassNames.nav,
                ),
                outside: cn(
                    'text-muted-foreground aria-selected:text-muted-foreground',
                    defaultClassNames.outside,
                ),
                range_end: cn(
                    'rounded-r-md bg-accent',
                    defaultClassNames.range_end,
                ),
                range_middle: cn(
                    'rounded-none',
                    defaultClassNames.range_middle,
                ),
                range_start: cn(
                    'rounded-l-md bg-accent',
                    defaultClassNames.range_start,
                ),
                root: cn('w-fit', defaultClassNames.root),
                today: cn(
                    'rounded-md bg-accent text-accent-foreground data-[selected=true]:bg-transparent',
                    defaultClassNames.today,
                ),
                week: cn('mt-1 flex w-full md:mt-2', defaultClassNames.week),
                week_number: cn(
                    'text-[0.8rem] text-muted-foreground select-none',
                    defaultClassNames.week_number,
                ),
                week_number_header: cn(
                    'w-(--cell-size) select-none',
                    defaultClassNames.week_number_header,
                ),
                weekday: cn(
                    'flex-1 rounded-md text-[0.8rem] font-normal text-muted-foreground select-none',
                    defaultClassNames.weekday,
                ),
                weekdays: cn('flex', defaultClassNames.weekdays),
                ...classNames,
            }}
            components={{
                Chevron: ({ className, orientation, ...properties_ }) => {
                    if (orientation === 'left') {
                        return (
                            <ChevronLeftIcon
                                className={cn('size-4', className)}
                                {...properties_}
                            />
                        );
                    }

                    return orientation === 'right' ? (
                        <ChevronRightIcon
                            className={cn('size-4', className)}
                            {...properties_}
                        />
                    ) : (
                        <ChevronDownIcon
                            className={cn('size-4', className)}
                            {...properties_}
                        />
                    );
                },
                DayButton: CalendarDayButton,
                Root: ({ className, rootRef, ...properties_ }) => {
                    return (
                        <div
                            className={cn(className)}
                            data-slot="calendar"
                            ref={rootRef}
                            {...properties_}
                        />
                    );
                },
                WeekNumber: ({ children, ...properties_ }) => {
                    return (
                        <td {...properties_}>
                            <div className="flex size-(--cell-size) items-center justify-center text-center">
                                {children}
                            </div>
                        </td>
                    );
                },
                ...components,
            }}
            formatters={{
                formatMonthDropdown: (date) => dropdownMonth.format(date),
                ...formatters,
            }}
            labels={{ labelDayButton: dayLabelIn(locale), ...labels }}
            locale={DAY_PICKER_LOCALES[locale]}
            showOutsideDays={showOutsideDays}
            weekStartsOn={weekStartsOn}
            {...properties}
        />
    );
}

function CalendarDayButton({
    className,
    day,
    modifiers,
    ...properties
}: React.ComponentProps<typeof DayButton>) {
    const defaultClassNames = getDefaultClassNames();

    const reference = React.useRef<HTMLButtonElement>(null);
    React.useEffect(() => {
        if (modifiers.focused) reference.current?.focus();
    }, [modifiers.focused]);

    return (
        <Button
            className={cn(
                'flex aspect-square size-auto w-full min-w-(--cell-size) flex-col gap-1 leading-none font-normal group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-[3px] group-data-[focused=true]/day:ring-ring/50 data-[range-end=true]:rounded-md data-[range-end=true]:rounded-r-md data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground data-[range-end=true]:hover:bg-primary data-[range-end=true]:hover:text-primary-foreground data-[range-middle=true]:rounded-none data-[range-middle=true]:bg-accent data-[range-middle=true]:text-accent-foreground data-[range-start=true]:rounded-md data-[range-start=true]:rounded-l-md data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground data-[range-start=true]:hover:bg-primary data-[range-start=true]:hover:text-primary-foreground data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground data-[selected-single=true]:hover:bg-primary data-[selected-single=true]:hover:text-primary-foreground dark:hover:text-accent-foreground dark:data-[range-end=true]:hover:bg-primary dark:data-[range-end=true]:hover:text-primary-foreground dark:data-[range-start=true]:hover:bg-primary dark:data-[range-start=true]:hover:text-primary-foreground dark:data-[selected-single=true]:hover:bg-primary dark:data-[selected-single=true]:hover:text-primary-foreground [&>span]:text-xs [&>span]:opacity-70',
                defaultClassNames.day,
                className,
            )}
            data-day={localIsoDate(day.date)}
            data-range-end={modifiers.range_end}
            data-range-middle={modifiers.range_middle}
            data-range-start={modifiers.range_start}
            data-selected-single={
                modifiers.selected &&
                !modifiers.range_start &&
                !modifiers.range_end &&
                !modifiers.range_middle
            }
            ref={reference}
            size="icon"
            variant="ghost"
            {...properties}
        />
    );
}

function dayLabelIn(locale: Locale): typeof labelDayButton {
    const dutchLabel = nl.labels?.labelDayButton;
    return typeof dutchLabel === 'function' && locale === Locale.Dutch
        ? dutchLabel
        : (...parameters) =>
              labelDayButton(...parameters).replace(ORDINAL_ENDING, '');
}

export { Calendar, CalendarDayButton, dayLabelIn };
