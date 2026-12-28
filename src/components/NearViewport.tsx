'use client';

import { type ReactNode, Suspense, useRef } from 'react';

import { IsFarFromView } from '~/components/LoadingStatus';
import { useIsClient } from '~/components/useIsClient';
import { cn } from '~/lib/utilities';

import {
    type NearViewportOptions,
    useIsNearViewport,
} from './useIsNearViewport';

export function NearViewport({
    children,
    early,
    fallback,
    idleAfterMs,
    margin,
}: Pick<NearViewportOptions, 'early' | 'idleAfterMs' | 'margin'> & {
    readonly children: ReactNode;
    readonly fallback: ReactNode;
}) {
    const container = useRef<HTMLDivElement>(null);
    const ready = useIsNearViewport(container, {
        early,
        idleAfterMs,
        margin,
    });
    const isFar = useIsClient() && !ready;
    return (
        <div
            className={cn(
                'min-w-0',
                isFar &&
                    '[&_[data-slot=skeleton]]:[animation-play-state:paused]',
            )}
            ref={container}
        >
            {ready ? (
                <Suspense fallback={fallback}>{children}</Suspense>
            ) : (
                <IsFarFromView value>{fallback}</IsFarFromView>
            )}
        </div>
    );
}
