import type { ComponentProps } from 'react';

import { cn } from '~/lib/utilities';

export function DashboardGrid({ className, ...props }: ComponentProps<'div'>) {
    return (
        <div
            className={cn(
                'grid min-w-0 grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-6 lg:*:col-span-3 2xl:grid-cols-12 2xl:*:col-span-6',
                className,
            )}
            {...props}
        />
    );
}
