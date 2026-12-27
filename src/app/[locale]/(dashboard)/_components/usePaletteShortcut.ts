'use client';

import { useEffect, useEffectEvent, useSyncExternalStore } from 'react';

import { isPageCovered } from '~/lib/auth/pageCover';

import { loadCommandPalette, prepareDialog } from './dashboardDialogs';

const APPLE_AGENT = /Mac|iPhone|iPad/u;
const APPLE_HINT = '⌘ K';
const OTHER_HINT = 'Ctrl K';
const PALETTE_KEY = 'k';

const MODIFIER_KEYS: ReadonlySet<string> = new Set(['Control', 'Meta']);

export function usePaletteHint(): string {
    return useSyncExternalStore(
        subscribeToNothing,
        () =>
            APPLE_AGENT.test(navigator.userAgent) ? APPLE_HINT : OTHER_HINT,
        () => APPLE_HINT,
    );
}

export function usePaletteShortcut(togglePalette: () => void): void {
    const toggle = useEffectEvent(togglePalette);
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (isPageCovered()) return;
            if (MODIFIER_KEYS.has(event.key)) {
                prepareDialog(loadCommandPalette);
                return;
            }
            if (
                event.key.toLowerCase() !== PALETTE_KEY ||
                !(event.metaKey || event.ctrlKey)
            )
                return;
            event.preventDefault();
            toggle();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);
}

function stopNothing(): void {
    return;
}

function subscribeToNothing(): () => void {
    return stopNothing;
}
