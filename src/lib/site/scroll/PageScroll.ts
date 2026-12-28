type Apply = () => void;
type Measure = () => Apply;

export class PageScroll {
    private readonly followers = new Set<Measure>();
    private frame = 0;
    private listening: AbortController | null = null;

    private readonly schedule = () => {
        if (this.frame === 0) this.frame = requestAnimationFrame(this.update);
    };

    private readonly update = () => {
        this.frame = 0;
        const changes = [...this.followers].map((measure) => measure());
        for (const apply of changes) apply();
    };

    private listen(): void {
        this.listening = new AbortController();
        const { signal } = this.listening;
        for (const type of ['resize', 'scroll'])
            window.addEventListener(type, this.schedule, {
                passive: true,
                signal,
            });
        const size = new ResizeObserver(this.schedule);
        size.observe(document.documentElement);
        signal.addEventListener('abort', () => size.disconnect());
    }

    private stop(): void {
        this.listening?.abort();
        this.listening = null;
        cancelAnimationFrame(this.frame);
        this.frame = 0;
    }

    follow(measure: Measure): () => void {
        this.followers.add(measure);
        if (this.listening === null) this.listen();
        this.schedule();
        return () => {
            this.followers.delete(measure);
            if (this.followers.size === 0) this.stop();
        };
    }
}

export const PAGE_SCROLL = new PageScroll();

export function scrolledShare(
    { height, top }: Pick<DOMRect, 'height' | 'top'>,
    viewHeight: number,
    startsAt: number,
): number {
    const start = startsAt * viewHeight;
    const distance = height - viewHeight + start;
    if (distance === 0) return 1;
    return Math.min(1, Math.max(0, (start - top) / distance));
}
