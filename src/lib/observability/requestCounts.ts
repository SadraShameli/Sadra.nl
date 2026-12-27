import 'server-only';
import { and, eq, gt, lte } from 'drizzle-orm';

import { db, rateLimitBucket } from '~/server/db';

export interface RequestLimit {
    readonly bucket: string;
    readonly key: string;
    readonly max: number;
    readonly windowMs: number;
}

export async function clearOldCounts(): Promise<void> {
    await db
        .delete(rateLimitBucket)
        .where(lte(rateLimitBucket.resetAt, new Date()));
}

export async function isStillWithin(limit: RequestLimit): Promise<boolean> {
    const running = await runningCount(limit);
    return running === undefined || running.count <= limit.max;
}

export async function secondsUntilReset(limit: RequestLimit): Promise<number> {
    const running = await runningCount(limit);
    const left =
        running === undefined ? 0 : running.resetAt.getTime() - Date.now();
    return Math.max(1, Math.ceil(left / 1000));
}

async function runningCount({ bucket, key }: RequestLimit) {
    const [running] = await db
        .select({
            count: rateLimitBucket.count,
            resetAt: rateLimitBucket.resetAt,
        })
        .from(rateLimitBucket)
        .where(
            and(
                eq(rateLimitBucket.bucket, bucket),
                eq(rateLimitBucket.key, key),
                gt(rateLimitBucket.resetAt, new Date()),
            ),
        );
    return running;
}
