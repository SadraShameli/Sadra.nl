'use client';

import { type RefObject, useEffect } from 'react';

import { useIsReducedMotion } from '~/components/useIsReducedMotion';
import { photoDrift } from '~/lib/site/photoDrift';
import { coast } from '~/lib/site/scroll/coast';
import { DragSpeed } from '~/lib/site/scroll/DragSpeed';
import { PAGE_SCROLL } from '~/lib/site/scroll/PageScroll';
import { Spring } from '~/lib/site/scroll/Spring';
import { TurningScroll } from '~/lib/site/TurningScroll';

import {
    canFollowScroll,
    followScroll,
    type PlacedPhoto,
} from './followScroll';

interface PinnedView {
    readonly settle: number;
    readonly shift: number;
}

const GLIDE = {
    damping: 20,
    mass: 1,
    restDelta: 0.05,
    restSpeed: 2,
    stiffness: 100,
};
const THROW_STOPPERS = ['keydown', 'pointerdown', 'wheel'] as const;

export function usePhotoStrip(
    track: RefObject<HTMLElement | null>,
    view: RefObject<HTMLElement | null>,
    row: RefObject<HTMLElement | null>,
): void {
    const isStill = useIsReducedMotion();

    useEffect(() => {
        const [section, pinned, strip] = [
            track.current,
            view.current,
            row.current,
        ];
        if (section === null || pinned === null || strip === null)
            return undefined;
        let placed: null | readonly PlacedPhoto[] = null;
        let stopFollowing: (() => void) | null = null;

        const slide = (shift: number) => {
            if (placed === null) return;
            const width = document.documentElement.clientWidth;
            strip.style.transform = `translate3d(${(-shift).toFixed(2)}px, 0, 0)`;
            for (const { center, photo } of placed)
                photo.style.setProperty(
                    '--photo-drift',
                    `${photoDrift(center - shift, width).toFixed(3)}%`,
                );
        };
        const glide = new Spring(0, GLIDE, slide);

        const pin = (): null | PinnedView => {
            if (placed === null || canFollowScroll()) return null;
            const { bottom, top } = section.getBoundingClientRect();
            const reach = window.innerHeight;
            if (top > reach * 2 || bottom < -reach) return null;
            const height = pinned.offsetHeight;
            const turn = new TurningScroll(
                section.offsetHeight - height,
                height,
            );
            return { settle: turn.settle(-top), shift: turn.sideways(-top) };
        };
        const settle = (settled: PinnedView) => {
            pinned.style.transform = `translate3d(0, ${settled.settle.toFixed(2)}px, 0)`;
        };
        const stopScrolling = PAGE_SCROLL.follow(() => {
            const next = pin();
            return () => {
                if (next === null) return;
                settle(next);
                glide.aim(next.shift);
            };
        });

        const measure = () => {
            stopFollowing?.();
            stopFollowing = null;
            if (isStill || !isPinned(strip)) {
                placed = null;
                pinned.style.removeProperty('transform');
                release(strip);
                if (isPinned(strip)) strip.removeAttribute('tabindex');
                else strip.tabIndex = 0;
                return;
            }
            strip.removeAttribute('tabindex');
            placed = photos(strip).map((photo) => ({
                center: photo.offsetLeft + photo.offsetWidth / 2,
                photo,
            }));
            if (canFollowScroll()) {
                stopFollowing = followScroll({
                    photos: placed,
                    pinned,
                    section,
                    strip,
                });
                return;
            }
            const next = pin();
            if (next !== null) settle(next);
            glide.jump(next?.shift ?? glide.get());
            slide(glide.get());
        };
        const resize = new ResizeObserver(measure);
        resize.observe(strip);

        const listening = new AbortController();
        const { signal } = listening;
        let isHeld = false;
        const hand = new DragSpeed();
        let stopThrow: (() => void) | null = null;
        const stopCoasting = () => {
            stopThrow?.();
            stopThrow = null;
        };
        for (const type of THROW_STOPPERS)
            window.addEventListener(type, stopCoasting, {
                capture: true,
                passive: true,
                signal,
            });

        strip.addEventListener(
            'pointerdown',
            (event) => {
                if (placed === null || event.button !== 0) return;
                isHeld = true;
                hand.start(event.clientX, event.timeStamp);
                strip.setPointerCapture(event.pointerId);
            },
            { signal },
        );
        strip.addEventListener(
            'pointermove',
            (event) => {
                if (!isHeld) return;
                scrollPage(-hand.move(event.clientX, event.timeStamp));
            },
            { signal },
        );
        strip.addEventListener(
            'pointerup',
            ({ timeStamp }) => {
                if (!isHeld) return;
                isHeld = false;
                stopThrow = throwPage(section, -hand.speedAt(timeStamp));
            },
            { signal },
        );
        strip.addEventListener(
            'pointercancel',
            () => {
                isHeld = false;
            },
            { signal },
        );
        strip.addEventListener(
            'wheel',
            (event) => {
                const isSideways =
                    Math.abs(event.deltaX) > Math.abs(event.deltaY);
                if (!isSideways || placed === null) return;
                event.preventDefault();
                event.stopPropagation();
                scrollPage(event.deltaX);
            },
            { passive: false, signal },
        );
        return () => {
            resize.disconnect();
            stopScrolling();
            stopFollowing?.();
            glide.stop();
            stopCoasting();
            listening.abort();
        };
    }, [isStill, row, track, view]);
}

function isPinned(strip: HTMLElement): boolean {
    return getComputedStyle(strip).overflowX !== 'auto';
}

function photos(strip: HTMLElement): HTMLElement[] {
    return [...strip.querySelectorAll<HTMLElement>('.photo-strip__photo')];
}

function release(strip: HTMLElement): void {
    strip.style.removeProperty('transform');
    for (const photo of photos(strip))
        photo.style.removeProperty('--photo-drift');
}

function scrollPage(distance: number): void {
    window.scrollBy({ behavior: 'instant', top: distance });
}

function throwPage(section: HTMLElement, speed: number): (() => void) | null {
    if (speed === 0) return null;
    const start = window.scrollY + section.getBoundingClientRect().top;
    const end = start + section.offsetHeight - window.innerHeight;
    return coast({
        from: window.scrollY,
        highest: Math.min(start, window.scrollY),
        lowest: Math.max(end, window.scrollY),
        move: (top) => window.scrollTo({ behavior: 'instant', top }),
        speed,
    });
}
