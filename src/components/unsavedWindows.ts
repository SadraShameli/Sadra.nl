import { onDiscard } from './pageVisit';

interface UnsavedWindow {
    readonly element: Element;
}

const unsaved = new Set<UnsavedWindow>();

export function holdUnsavedWindow(element: Element): () => void {
    const held: UnsavedWindow = { element };
    unsaved.add(held);
    const stopListening = onDiscard(() => unsaved.delete(held));
    return () => {
        stopListening();
        queueMicrotask(() => unsaved.delete(held));
    };
}

export function isUnsavedWindowLeft(): boolean {
    return [...unsaved].some(({ element }) => element.isConnected);
}
