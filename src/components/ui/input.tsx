import type * as React from 'react';

import { FIELD_SURFACE_CLASS } from '~/components/ui/field-surface';
import { cn } from '~/lib/utilities';

const FREE_TEXT_TYPES: ReadonlySet<string> = new Set(['search', 'text']);

export const NUMBER_INPUT_CLASS = 'max-w-28 tabular-nums';

function Input({
    className,
    inputMode,
    type,
    ...properties
}: React.ComponentProps<'input'>) {
    return (
        <input
            className={cn(
                FIELD_SURFACE_CLASS,
                'flex h-10 w-full min-w-0 px-3 py-1 file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground md:h-9',
                '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
                'selection:bg-primary selection:text-primary-foreground',
                'disabled:pointer-events-none',
                className,
            )}
            data-slot="input"
            dir={
                inputMode === undefined && FREE_TEXT_TYPES.has(type ?? 'text')
                    ? 'auto'
                    : undefined
            }
            inputMode={inputMode}
            type={type}
            {...properties}
        />
    );
}

export { Input };
