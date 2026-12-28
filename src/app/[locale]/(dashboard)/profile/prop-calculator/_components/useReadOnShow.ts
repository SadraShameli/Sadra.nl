'use client';

import { useMemo, useSyncExternalStore } from 'react';

import { unsubscribeNothing } from './subscribeNever';

export function useReadOnShow<T>(read: () => T): null | T {
    const { current, subscribe } = useMemo(() => readingOf(read), [read]);
    return useSyncExternalStore(subscribe, current, unknownOnServer);
}

function readingOf<T>(read: () => T) {
    let reading: null | T = null;
    return {
        current: () => reading,
        subscribe: (onChange: () => void) => {
            reading = read();
            onChange();
            return unsubscribeNothing;
        },
    };
}

function unknownOnServer(): null {
    return null;
}
