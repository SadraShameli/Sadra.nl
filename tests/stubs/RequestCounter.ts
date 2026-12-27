import type { RequestLimit } from '~/lib/observability/requestCounts';

export class RequestCounter {
    readonly #counts = new Map<string, { count: number; resetAt: number }>();

    get stored(): string {
        return [...this.#counts.keys()].join(' ');
    }

    #running({ bucket, key }: RequestLimit) {
        const found = this.#counts.get(`${bucket} ${key}`);
        return found !== undefined && found.resetAt > Date.now()
            ? found
            : undefined;
    }

    readonly consume = (limit: RequestLimit): Promise<boolean> => {
        const running = this.#running(limit) ?? {
            count: 0,
            resetAt: Date.now() + limit.windowMs,
        };
        const count = Math.min(running.count + 1, limit.max + 1);
        this.#counts.set(`${limit.bucket} ${limit.key}`, { ...running, count });
        return Promise.resolve(count <= limit.max);
    };

    readonly isStillWithin = (limit: RequestLimit): Promise<boolean> =>
        Promise.resolve((this.#running(limit)?.count ?? 0) <= limit.max);

    readonly secondsUntilReset = (limit: RequestLimit): Promise<number> =>
        Promise.resolve(
            Math.ceil(
                ((this.#running(limit)?.resetAt ?? 0) - Date.now()) / 1000,
            ),
        );
}
