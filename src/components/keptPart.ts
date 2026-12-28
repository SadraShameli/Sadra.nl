import { type ComponentType, useSyncExternalStore } from 'react';

import { latePart } from '~/components/latePart';

export function keptPart<Properties extends object>(
    load: () => Promise<ComponentType<Properties>>,
): () => { readonly Part: ComponentType<Properties> | null } {
    const listeners = new Set<() => void>();
    let shown: ComponentType<Properties> | null = null;
    let isLoading = false;
    let isLoaded = false;

    const show = (part: ComponentType<Properties>) => {
        shown = part;
        for (const tell of listeners) tell();
    };

    const loadPart = latePart(async () => {
        const part = await load();
        isLoaded = true;
        show(part);
        return part;
    });

    const start = async () => {
        isLoading = true;
        const { default: notice } = await loadPart();
        isLoading = false;
        if (!isLoaded) show(notice);
    };

    const subscribe = (onChange: () => void) => {
        listeners.add(onChange);
        if (!isLoaded && !isLoading) void start();
        return () => {
            listeners.delete(onChange);
        };
    };

    return function useKeptPart() {
        return {
            Part: useSyncExternalStore(subscribe, () => shown, nothingYet),
        };
    };
}

function nothingYet(): null {
    return null;
}
