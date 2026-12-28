'use client';

import { useEffect, useEffectEvent } from 'react';
import { flushSync } from 'react-dom';

import { isUnsavedWindowLeft } from './unsavedWindows';

export function useOnLeave(onLeave: () => void): void {
    const leave = useEffectEvent(() => {
        if (!isUnsavedWindowLeft()) onLeave();
    });
    useEffect(() => {
        const leaveSite = () => flushSync(leave);
        window.addEventListener('pagehide', leaveSite);
        return () => {
            window.removeEventListener('pagehide', leaveSite);
            leave();
        };
    }, []);
}
