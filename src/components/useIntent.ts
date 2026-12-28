'use client';

import { useEffect, useRef } from 'react';

const REST_MS = 80;

export type IntentHandlers = ReturnType<ReturnType<typeof useIntent>>;

export function useIntent<Target>(onIntent: (target: Target) => void) {
    const isPointerOver = useRef(false);
    const rest = useRef<number>(undefined);
    const forget = () => window.clearTimeout(rest.current);
    const activate = (target: Target) => {
        forget();
        onIntent(target);
    };
    useEffect(() => () => window.clearTimeout(rest.current), []);
    return (target: Target) => ({
        onFocus: () => {
            if (!isPointerOver.current) activate(target);
        },
        onPointerEnter: () => {
            isPointerOver.current = true;
            forget();
            rest.current = window.setTimeout(() => activate(target), REST_MS);
        },
        onPointerLeave: () => {
            isPointerOver.current = false;
            forget();
        },
        onTouchStart: () => activate(target),
    });
}
