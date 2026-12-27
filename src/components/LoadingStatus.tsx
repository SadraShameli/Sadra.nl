'use client';

import { createContext, use, useEffect } from 'react';

import { beginWait } from '~/components/waits';

export const IsFarFromView = createContext(false);

export function LoadingStatus({
    children,
    isWaiting = true,
}: {
    readonly children: string;
    readonly isWaiting?: boolean;
}): null {
    const isFar = use(IsFarFromView);
    const isAwaited = isWaiting && !isFar;
    useEffect(
        () => (isAwaited ? beginWait(children) : undefined),
        [children, isAwaited],
    );
    return null;
}
