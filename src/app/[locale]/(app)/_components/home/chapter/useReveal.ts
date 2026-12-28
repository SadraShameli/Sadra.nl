'use client';

import { type RefObject, useEffect } from 'react';

import { isReducedMotionPreferred } from '~/components/useIsReducedMotion';

export enum RevealState {
    Armed = 'armed',
    Playing = 'playing',
}

const REVEAL_MARGIN = '0px 0px -14% 0px';

export function useReveal(reference: RefObject<HTMLElement | null>): void {
    useEffect(() => {
        const element = reference.current;
        if (
            element === null ||
            isReducedMotionPreferred() ||
            element.getBoundingClientRect().top < window.innerHeight
        )
            return undefined;
        showState(element, RevealState.Armed);
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry?.isIntersecting) return;
                observer.disconnect();
                showState(element, RevealState.Playing);
            },
            { rootMargin: REVEAL_MARGIN },
        );
        observer.observe(element);
        return () => {
            observer.disconnect();
            showState(element, null);
        };
    }, [reference]);
}

function showState(element: HTMLElement, state: null | RevealState): void {
    if (state === null) delete element.dataset.reveal;
    else element.dataset.reveal = state;
}
