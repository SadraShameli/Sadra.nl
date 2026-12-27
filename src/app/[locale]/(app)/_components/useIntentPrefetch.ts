'use client';

import { useEffect, useRef, useState } from 'react';

const REST_MS = 80;

export function useIntentPrefetch() {
    const [active, setActive] = useState(false);
    const rest = useRef<number>(undefined);
    const forget = () => window.clearTimeout(rest.current);
    const activate = () => {
        forget();
        setActive(true);
    };
    useEffect(() => () => window.clearTimeout(rest.current), []);
    return {
        onFocus: activate,
        onPointerEnter: () => {
            forget();
            rest.current = window.setTimeout(activate, REST_MS);
        },
        onPointerLeave: forget,
        onTouchStart: activate,
        prefetch: active,
    } as const;
}
