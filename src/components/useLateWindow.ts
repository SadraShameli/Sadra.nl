'use client';

import { type ComponentType, useEffect, useEffectEvent } from 'react';

import { useLoadedOnIntent } from '~/components/useLoadedOnIntent';

export function useLateWindow<Properties>(
    load: () => Promise<ComponentType<Properties>>,
    isAsked: boolean,
    show: (isShown: boolean) => void,
): ComponentType<Properties> | null {
    const { loadPart, needPart, Part } = useLoadedOnIntent(load);
    const prepare = useEffectEvent(() => {
        if (isAsked) needPart(show);
        else loadPart();
    });
    useEffect(() => prepare(), [isAsked]);
    return Part;
}
