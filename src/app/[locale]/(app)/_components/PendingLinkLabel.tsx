'use client';

import type { ReactNode } from 'react';

import { useLinkStatus } from 'next/link';

export function PendingLinkLabel({
    children,
}: {
    readonly children: ReactNode;
}) {
    const { pending } = useLinkStatus();
    return (
        <span
            className="transition-opacity delay-100 data-[pending=true]:opacity-50"
            data-pending={pending}
        >
            {children}
        </span>
    );
}
