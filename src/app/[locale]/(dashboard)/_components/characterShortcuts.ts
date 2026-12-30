import { useSyncExternalStore } from 'react';

import { localStorageOrNull } from '~/lib/browserStorage';

const KEY = 'dashboard-character-shortcuts';
const listeners = new Set<() => void>();
let localChoice: boolean | undefined;

function read(): boolean {
    if (localChoice !== undefined) return localChoice;
    try {
        return localStorageOrNull()?.getItem(KEY) !== 'off';
    } catch {
        return true;
    }
}

function subscribe(notify: () => void) {
    listeners.add(notify);
    const changed = (event: StorageEvent) => {
        if (event.key === KEY || event.key === null) {
            localChoice = undefined;
            notify();
        }
    };
    window.addEventListener('storage', changed);
    return () => {
        listeners.delete(notify);
        window.removeEventListener('storage', changed);
    };
}

export function useCharacterShortcuts() {
    return useSyncExternalStore(subscribe, read, () => true);
}

export function setCharacterShortcuts(enabled: boolean) {
    const storage = localStorageOrNull();
    try {
        storage?.setItem(KEY, enabled ? 'on' : 'off');
        localChoice = storage === null ? enabled : undefined;
    } catch {
        localChoice = enabled;
    }
    for (const notify of listeners) notify();
}
