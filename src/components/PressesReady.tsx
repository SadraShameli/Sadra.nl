'use client';

import { useEffect } from 'react';

import { PRESSES_READY } from '~/lib/site/keepPresses';

export function PressesReady() {
    useEffect(() => {
        const timer = setTimeout(
            () => document.dispatchEvent(new Event(PRESSES_READY)),
            0,
        );
        return () => clearTimeout(timer);
    }, []);
    return null;
}
