'use client';

import type Lenis from 'lenis';

import { createContext, type RefObject, useCallback, useContext } from 'react';

export const PageGlide = createContext<RefObject<Lenis | null> | null>(null);

export function useGlideTo(): (top: number) => void {
    const glide = useContext(PageGlide);
    return useCallback(
        (top) => {
            const lenis = glide?.current;
            if (lenis) lenis.scrollTo(top);
            else window.scrollTo({ behavior: 'instant', top });
        },
        [glide],
    );
}
