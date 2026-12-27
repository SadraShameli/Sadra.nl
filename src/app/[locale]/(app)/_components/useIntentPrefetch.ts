'use client';

import { useEffect, useRef, useState } from 'react';

const REST_MS = 80;

export function useIntentPrefetch(target = '') {
    const [wanted, setWanted] = useState<string>();
    const isPointerOver = useRef(false);
    const rest = useRef<number>(undefined);
    const forget = () => window.clearTimeout(rest.current);
    const activate = () => {
        forget();
        setWanted(target);
    };
    useEffect(() => () => window.clearTimeout(rest.current), []);
    return {
        onFocus: () => {
            if (!isPointerOver.current) activate();
        },
        onPointerEnter: () => {
            isPointerOver.current = true;
            forget();
            rest.current = window.setTimeout(activate, REST_MS);
        },
        onPointerLeave: () => {
            isPointerOver.current = false;
            forget();
        },
        onTouchStart: activate,
        prefetch: wanted === target,
    } as const;
}
