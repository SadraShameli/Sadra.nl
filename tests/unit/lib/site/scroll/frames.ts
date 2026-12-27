import { vi } from 'vitest';

export class Frames {
    private now = 0;
    private readonly waiting = new Map<number, FrameRequestCallback>();
    private last = 0;

    constructor() {
        vi.stubGlobal('performance', { now: () => this.now });
        vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
            this.last += 1;
            this.waiting.set(this.last, run);
            return this.last;
        });
        vi.stubGlobal('cancelAnimationFrame', (id: number) => {
            this.waiting.delete(id);
        });
    }

    get isIdle(): boolean {
        return this.waiting.size === 0;
    }

    pass(milliseconds: number, step = 16): void {
        for (const end = this.now + milliseconds; this.now < end;) {
            this.now += step;
            const due = this.waiting.values().toArray();
            this.waiting.clear();
            for (const run of due) run(this.now);
        }
    }
}
