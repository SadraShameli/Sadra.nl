'use client';

import { useLayoutEffect, useSyncExternalStore } from 'react';

import type { Backdrop } from '~/lib/site/atmosphere/Backdrop';

const listeners = new Set<() => void>();

const wanted = new Map<symbol, Backdrop>();

export function useShowBackdrop(backdrop: Backdrop): void {
    useLayoutEffect(() => {
        const page = Symbol('page with a backdrop');
        wanted.set(page, backdrop);
        notify();
        return () => {
            wanted.delete(page);
            notify();
        };
    }, [backdrop]);
}

export function useShownBackdrop(): Backdrop | null {
    return useSyncExternalStore(subscribe, newestBackdrop, noBackdrop);
}

function newestBackdrop(): Backdrop | null {
    return [...wanted.values()].at(-1) ?? null;
}

function noBackdrop(): null {
    return null;
}

function notify(): void {
    for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}
