'use client';

import 'lenis/dist/lenis.css';

import type Lenis from 'lenis';
import { type ReactNode, useEffect, useRef } from 'react';

import { PageGlide } from '~/components/pageGlide';
import { PageScrollbar } from '~/components/PageScrollbar';
import { useIsReducedMotion } from '~/components/useIsReducedMotion';
import { hasFinePointer } from '~/lib/site/finePointer';
import { holdPageUnderMenu } from '~/lib/site/wheelOverMenu';

const CATCH_UP = 0.1;
const INTERRUPTIONS = ['keydown', 'pointerdown'] as const;
const LOCKED_PAGE_ATTRIBUTE = 'data-scroll-locked';

export function SmoothScroll({ children }: { readonly children: ReactNode }) {
    const isStill = useIsReducedMotion();
    const glide = useRef<Lenis | null>(null);

    useEffect(() => {
        if (isStill || !hasFinePointer()) return undefined;
        const lifetime = new AbortController();
        const { signal } = lifetime;
        const start = async () => {
            const lenis = await openGlide(signal);
            if (!signal.aborted) glide.current = lenis;
        };
        void start();
        return () => {
            lifetime.abort();
            glide.current = null;
        };
    }, [isStill]);

    return (
        <PageGlide value={glide}>
            {children}
            <PageScrollbar />
        </PageGlide>
    );
}

async function loadGlide() {
    try {
        const { default: Glide } = await import('lenis');
        return Glide;
    } catch (error) {
        console.warn('The smooth scrolling could not be loaded:', error);
        return null;
    }
}

async function openGlide(signal: AbortSignal): Promise<Lenis | null> {
    const Glide = await loadGlide();
    if (signal.aborted || Glide === null) return null;
    const lenis = new Glide({
        allowNestedScroll: true,
        autoRaf: true,
        lerp: CATCH_UP,
        stopInertiaOnNavigate: true,
        virtualScroll: ({ event }) =>
            !document.body.hasAttribute(LOCKED_PAGE_ATTRIBUTE) &&
            !holdPageUnderMenu(event),
    });
    for (const type of INTERRUPTIONS)
        window.addEventListener(type, () => lenis.reset(), {
            capture: true,
            signal,
        });
    signal.addEventListener('abort', () => lenis.destroy());
    return lenis;
}
