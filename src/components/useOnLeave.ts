'use client';

import { useEffect, useEffectEvent } from 'react';

import { isUnsavedWindowLeft } from './unsavedWindows';

export function useOnLeave(onLeave: () => void): void {
    const leave = useEffectEvent(onLeave);
    useEffect(
        () => () => {
            if (!isUnsavedWindowLeft()) leave();
        },
        [],
    );
}
