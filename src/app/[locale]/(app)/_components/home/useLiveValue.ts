'use client';

import { useEffect, useEffectEvent } from 'react';

import type { LiveValue } from '~/lib/site/scroll/LiveValue';

export function useLiveValue<Value>(
    live: LiveValue<Value>,
    show: (value: Value) => void,
): void {
    const showLatest = useEffectEvent(show);
    useEffect(() => {
        showLatest(live.get());
        return live.subscribe((value) => showLatest(value));
    }, [live]);
}
