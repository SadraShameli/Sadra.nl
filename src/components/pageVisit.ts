import { LiveValue } from '~/lib/site/scroll/LiveValue';

const discards = new LiveValue(0);

export function discardShownVisit(): void {
    discards.set(discards.get() + 1);
}

export function onDiscard(listener: () => void): () => void {
    return discards.subscribe(listener);
}
