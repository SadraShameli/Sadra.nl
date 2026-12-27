'use client';

import * as TogglePrimitive from '@radix-ui/react-toggle';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '~/lib/utilities';

const toggleVariants = cva(
    'inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium whitespace-nowrap ring-offset-background transition-[color,box-shadow] hover:bg-muted hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
    {
        defaultVariants: {
            size: 'default',
            variant: 'default',
        },
        variants: {
            size: {
                default: 'h-10 min-w-10 px-3 md:h-9 md:min-w-9',
                lg: 'h-10 min-w-10 px-5',
                sm: 'h-10 min-w-10 px-2.5 md:h-8 md:min-w-8',
            },
            variant: {
                bare: 'bg-transparent',
                default: 'bg-transparent data-[state=on]:selected-option',
                outline:
                    'border border-input bg-transparent hover:bg-accent hover:text-accent-foreground data-[state=on]:selected-option',
            },
        },
    },
);

const Toggle = React.forwardRef<
    React.ComponentRef<typeof TogglePrimitive.Root>,
    React.ComponentPropsWithoutRef<typeof TogglePrimitive.Root> &
        VariantProps<typeof toggleVariants>
>(({ className, size, variant, ...properties }, reference) => (
    <TogglePrimitive.Root
        className={cn(toggleVariants({ className, size, variant }))}
        data-slot="toggle"
        ref={reference}
        {...properties}
    />
));

Toggle.displayName = TogglePrimitive.Root.displayName;

export { Toggle, toggleVariants };
