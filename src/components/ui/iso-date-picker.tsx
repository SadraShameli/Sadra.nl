'use client';

import { format as formatDate } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import * as React from 'react';

import { Button } from '~/components/ui/button';
import type { CalendarWeekStart } from '~/components/ui/calendar';
import { loadCalendar, warmUp } from '~/components/ui/calendarParts';
import { Input } from '~/components/ui/input';
import {
    CALENDAR_POPOVER_CLASS,
    Popover,
    PopoverAnchor,
    PopoverContent,
    PopoverTrigger,
} from '~/components/ui/popover';
import { useLateWindow } from '~/components/useLateWindow';
import { useOnLeave } from '~/components/useOnLeave';
import { readTypedDate } from '~/lib/i18n/typedDate';
import { useText } from '~/lib/i18n/useText';
import { parseLocalDate } from '~/lib/localDate';
import { cn } from '~/lib/utilities';

const ISO_DATE_FORMAT = 'yyyy-MM-dd';

void warmUp(loadCalendar);

export function IsoDatePicker({
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    'aria-label': ariaLabel,
    className,
    disabled,
    id,
    max,
    min,
    name,
    onBlur,
    onChange,
    placeholder,
    ref,
    value,
    weekStartsOn,
}: {
    readonly 'aria-describedby'?: string | undefined;
    readonly 'aria-invalid'?: boolean;
    readonly 'aria-label'?: string;
    readonly className?: string;
    readonly disabled?: boolean;
    readonly id?: string;
    readonly max?: string | undefined;
    readonly min?: string | undefined;
    readonly name?: string;
    readonly onBlur?: () => void;
    readonly onChange: (isoDate: string) => void;
    readonly placeholder?: string | undefined;
    readonly ref?: React.Ref<HTMLInputElement>;
    readonly value: null | string | undefined;
    readonly weekStartsOn?: CalendarWeekStart;
}) {
    const { format, t } = useText('common');
    const [isOpen, setIsOpen] = React.useState(false);
    useOnLeave(() => setIsOpen(false));
    const { Part: Calendar } = useLateWindow(
        loadCalendar,
        isOpen,
        setIsOpen,
        false,
    );
    const [typed, setTyped] = React.useState<null | string>(null);
    const stored = value ?? '';
    const selected = parseLocalDate(stored);
    const minDate = parseLocalDate(min);
    const maxDate = parseLocalDate(max);
    const written = selected === undefined ? stored : format.date(selected);
    return (
        <Popover onOpenChange={setIsOpen} open={isOpen && Calendar !== null}>
            <PopoverAnchor asChild>
                <div className={cn('relative w-full', className)}>
                    <Input
                        aria-describedby={ariaDescribedBy}
                        aria-invalid={ariaInvalid}
                        aria-label={ariaLabel}
                        autoComplete="off"
                        className="pr-11"
                        data-slot="iso-date-input"
                        disabled={disabled}
                        id={id}
                        name={name}
                        onBlur={() => {
                            setTyped(null);
                            onBlur?.();
                        }}
                        onChange={({ target }) => {
                            setTyped(target.value);
                            onChange(
                                readTypedDate(target.value) ?? target.value,
                            );
                        }}
                        placeholder={
                            placeholder ?? t('datePicker.isoPlaceholder')
                        }
                        ref={ref}
                        type="text"
                        value={
                            typed !== null &&
                            (readTypedDate(typed) ?? typed) === stored
                                ? typed
                                : written
                        }
                    />
                    <PopoverTrigger asChild>
                        <Button
                            aria-label={t('datePicker.openCalendar')}
                            className="absolute top-1/2 right-0.5 size-9 -translate-y-1/2 text-muted-foreground md:size-8"
                            disabled={disabled}
                            size="icon-sm"
                            type="button"
                            variant="ghost"
                        >
                            <CalendarIcon />
                        </Button>
                    </PopoverTrigger>
                </div>
            </PopoverAnchor>
            <PopoverContent
                align="start"
                aria-label={ariaLabel ?? t('datePicker.pickDate')}
                className={CALENDAR_POPOVER_CLASS}
            >
                {Calendar !== null && (
                    <Calendar
                        {...(selected && { defaultMonth: selected })}
                        disabled={[
                            ...(minDate === undefined
                                ? []
                                : [{ before: minDate }]),
                            ...(maxDate === undefined
                                ? []
                                : [{ after: maxDate }]),
                        ]}
                        mode="single"
                        onSelect={(date) => {
                            onChange(
                                date === undefined
                                    ? ''
                                    : formatDate(date, ISO_DATE_FORMAT),
                            );
                            setIsOpen(false);
                        }}
                        selected={selected}
                        weekStartsOn={weekStartsOn}
                    />
                )}
            </PopoverContent>
        </Popover>
    );
}
