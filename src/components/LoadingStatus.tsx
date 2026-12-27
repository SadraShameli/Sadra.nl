'use client';

import { useEffect } from 'react';

import { beginWait } from '~/components/waits';

export function LoadingStatus({
    children,
    isWaiting = true,
}: {
    readonly children: string;
    readonly isWaiting?: boolean;
}): null {
    useEffect(
        () => (isWaiting ? beginWait(children) : undefined),
        [children, isWaiting],
    );
    return null;
}
