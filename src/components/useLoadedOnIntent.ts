'use client';

import { type ComponentType, useState } from 'react';

export function useLoadedOnIntent<Properties>(
    load: () => Promise<ComponentType<Properties>>,
): {
    readonly loadPart: () => void;
    readonly Part: ComponentType<Properties> | null;
} {
    const [Part, setPart] = useState<ComponentType<Properties> | null>(null);
    const loadPart = async () => {
        if (Part !== null) return;
        try {
            const loaded = await load();
            setPart(() => loaded);
        } catch (error) {
            console.warn('A part of the page could not load:', error);
        }
    };
    return { loadPart: () => void loadPart(), Part };
}
