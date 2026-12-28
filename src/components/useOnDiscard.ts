'use client';

import { useEffect, useEffectEvent } from 'react';

import { onDiscard } from './pageVisit';

export function useOnDiscard(forget: () => void): void {
    const discard = useEffectEvent(forget);
    useEffect(
        () =>
            onDiscard(() => {
                discard();
            }),
        [],
    );
}
