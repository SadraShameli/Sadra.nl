'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import { useOnLeave } from '~/components/useOnLeave';

interface TryAgain {
    readonly isWaiting: boolean;
    readonly tryAgain: () => void;
}

export function useTryAgain(run: () => void): TryAgain {
    const [isWaiting, setIsWaiting] = useState(false);
    const runOnceOnline = useEffectEvent(() => {
        setIsWaiting(false);
        run();
    });
    useEffect(() => {
        if (!isWaiting) return undefined;
        const lifetime = new AbortController();
        const { signal } = lifetime;
        window.addEventListener('online', () => runOnceOnline(), { signal });
        return () => lifetime.abort();
    }, [isWaiting]);
    useOnLeave(() => setIsWaiting(false));
    return {
        isWaiting,
        tryAgain: () => {
            const isTried = isWaiting || navigator.onLine;
            setIsWaiting(!isTried);
            if (isTried) run();
        },
    };
}
