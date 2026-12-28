import type { ReactNode } from 'react';

import { PageBackdrop } from '~/components/atmosphere/PageBackdrop';
import type { Backdrop } from '~/lib/site/atmosphere/Backdrop';
import { cn } from '~/lib/utilities';

export function CapsulePage({
    backdrop,
    children,
    className,
}: {
    readonly backdrop: Backdrop;
    readonly children: ReactNode;
    readonly className?: string;
}) {
    return (
        <main className="px-4 py-16">
            <PageBackdrop backdrop={backdrop} />
            <div className={cn('mx-auto w-full max-w-capsule', className)}>
                {children}
            </div>
        </main>
    );
}
