import { LiveValue } from '~/lib/site/scroll/LiveValue';

interface Wait {
    readonly said: string;
}

export const waits = new LiveValue<readonly Wait[]>([]);

export function beginWait(said: string): () => void {
    const wait = { said };
    waits.set([...waits.get(), wait]);
    return () => waits.set(waits.get().filter((other) => other !== wait));
}
