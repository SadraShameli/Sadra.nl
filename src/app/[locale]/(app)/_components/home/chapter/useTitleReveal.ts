'use client';

import { type RefObject, useEffect } from 'react';

import type { LiveValue } from '~/lib/site/scroll/LiveValue';

import { isReducedMotionPreferred } from '~/components/useIsReducedMotion';

import { RevealState } from './useReveal';

const READING_AREA_MARGIN = '-6% 0px -14% 0px';
const READABLE_OPACITY = 0.35;

interface FadingText {
    readonly share: LiveValue<number>;
    readonly text: RefObject<HTMLElement | null>;
}

export function useTitleReveal(
    title: RefObject<HTMLElement | null>,
    { share, text }: Partial<FadingText> = {},
): void {
    useEffect(() => {
        const element = title.current;
        if (element === null || isReducedMotionPreferred()) return undefined;
        let isInReadingArea = false;
        const followText = () => {
            const opacity = opacityOf(text?.current);
            if (opacity === 0) element.dataset.reveal = RevealState.Armed;
            else if (
                isInReadingArea &&
                opacity >= READABLE_OPACITY &&
                element.dataset.reveal === RevealState.Armed
            )
                element.dataset.reveal = RevealState.Playing;
        };
        const screen = new IntersectionObserver(([entry]) => {
            if (entry?.isIntersecting === false)
                element.dataset.reveal = RevealState.Armed;
        });
        const readingArea = new IntersectionObserver(
            ([entry]) => {
                isInReadingArea = entry?.isIntersecting === true;
                followText();
            },
            { rootMargin: READING_AREA_MARGIN },
        );
        screen.observe(element);
        readingArea.observe(element);
        const stopFollowing = share?.subscribe(() =>
            queueMicrotask(followText),
        );
        return () => {
            stopFollowing?.();
            screen.disconnect();
            readingArea.disconnect();
            if (element.dataset.reveal === RevealState.Armed)
                delete element.dataset.reveal;
        };
    }, [share, text, title]);
}

function opacityOf(element: HTMLElement | null | undefined): number {
    return element ? Number(getComputedStyle(element).opacity) : 1;
}
