import { type ComponentType, useSyncExternalStore } from 'react';

import { latePart } from '~/components/latePart';

export function keptPart<Properties extends object>(
    load: () => Promise<ComponentType<Properties>>,
): () => ComponentType<Properties> | null {
    const loadPart = latePart(load);
    const listeners = new Set<() => void>();
    let part: ComponentType<Properties> | null = null;
    let isAsked = false;

    const start = async () => {
        const loaded = await loadPart();
        part = loaded.default;
        for (const tell of listeners) tell();
    };

    const subscribe = (onChange: () => void) => {
        listeners.add(onChange);
        if (!isAsked) {
            isAsked = true;
            void start();
        }
        return () => {
            listeners.delete(onChange);
        };
    };

    return function useKeptPart() {
        return useSyncExternalStore(subscribe, () => part, nothingYet);
    };
}

function nothingYet(): null {
    return null;
}
