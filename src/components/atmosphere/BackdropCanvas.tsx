'use client';

import { useTheme } from 'next-themes';
import { useEffect, useRef } from 'react';

import { useIsReducedMotion } from '~/components/useIsReducedMotion';
import { Backdrop } from '~/lib/site/atmosphere/Backdrop';
import { FrameLoop } from '~/lib/site/atmosphere/FrameLoop';
import { openRenderer } from '~/lib/site/atmosphere/openRenderer';
import { parseColorMode } from '~/lib/theme';

import { useShownBackdrop } from './backdropStore';

const APPEARS_IN_MS = 700;
const GONE_AFTER_SCREENS = 0.9;
const STILL_SECONDS = 4;

export function BackdropCanvas() {
    const reference = useRef<HTMLCanvasElement>(null);
    const colorMode = parseColorMode(useTheme().resolvedTheme);
    const isStill = useIsReducedMotion();
    const backdrop = useShownBackdrop();

    useEffect(() => {
        const canvas = reference.current;
        if (canvas === null || backdrop === null) return undefined;
        const lifetime = new AbortController();
        const { signal } = lifetime;

        const start = async () => {
            const BackdropRenderer = await loadRenderer();
            if (signal.aborted || BackdropRenderer === null) return;
            const renderer = openRenderer(
                canvas,
                (surface, gl) =>
                    new BackdropRenderer(surface, gl, backdrop, colorMode),
            );
            if (renderer === null) return;
            const frames = new FrameLoop(
                (seconds) =>
                    renderer.draw({ fade: fadeOf(backdrop), seconds }),
                isStill ? STILL_SECONDS : null,
            );
            let isRunning = false;
            const follow = () => {
                const isSeen = !document.hidden && fadeOf(backdrop) > 0;
                if (isSeen && (!isRunning || isStill)) frames.start();
                if (!isSeen && isRunning) {
                    frames.stop();
                    renderer.draw({ fade: 0, seconds: 0 });
                }
                isRunning = isSeen;
            };
            document.addEventListener('visibilitychange', follow, { signal });
            window.addEventListener('resize', follow, { signal });
            window.addEventListener('scroll', follow, {
                passive: true,
                signal,
            });
            signal.addEventListener('abort', () => {
                frames.stop();
                renderer.dispose();
            });
            follow();
            if (!isStill)
                canvas.animate({ opacity: [0, 1] }, APPEARS_IN_MS);
        };
        void start();
        return () => lifetime.abort();
    }, [backdrop, colorMode, isStill]);

    return <canvas className="absolute inset-0 size-full" ref={reference} />;
}

function fadeOf(backdrop: Backdrop): number {
    if (backdrop === Backdrop.Halftone) return 1;
    const screens = window.scrollY / window.innerHeight;
    return Math.max(0, 1 - screens / GONE_AFTER_SCREENS);
}

async function loadRenderer() {
    try {
        const { BackdropRenderer } = await import(
            '~/lib/site/atmosphere/BackdropRenderer'
        );
        return BackdropRenderer;
    } catch (error) {
        console.warn('The background could not be loaded:', error);
        return null;
    }
}
