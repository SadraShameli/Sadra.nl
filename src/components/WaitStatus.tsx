'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import { waits } from '~/components/waits';

const SAID_AFTER_MS = 700;

export function WaitStatus() {
    const [said, setSaid] = useState('');
    const isWaiting = useSyncExternalStore(subscribe, hasWaits, hasNoWaits);
    useEffect(() => {
        if (!isWaiting) return undefined;
        const timer = setTimeout(
            () => setSaid(waits.get()[0]?.said ?? ''),
            SAID_AFTER_MS,
        );
        return () => {
            clearTimeout(timer);
            setSaid('');
        };
    }, [isWaiting]);
    return (
        <span aria-live="polite" className="sr-only" role="status">
            {said}
        </span>
    );
}

function hasNoWaits(): false {
    return false;
}

function hasWaits(): boolean {
    return waits.get().length > 0;
}

function subscribe(onChange: () => void): () => void {
    return waits.subscribe(onChange);
}
