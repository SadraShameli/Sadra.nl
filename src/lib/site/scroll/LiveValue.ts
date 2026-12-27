export class LiveValue<Value> {
    private readonly listeners = new Set<(value: Value) => void>();

    constructor(private value: Value) {}

    get(): Value {
        return this.value;
    }

    set(value: Value): void {
        if (Object.is(value, this.value)) return;
        this.value = value;
        for (const listener of this.listeners) listener(value);
    }

    subscribe(listener: (value: Value) => void): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }
}
