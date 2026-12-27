import 'server-only';
import { and, eq, lte } from 'drizzle-orm';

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

export async function secondsUntilReset({
    bucket,
    key,
}: RequestLimit): Promise<number> {
    const [running] = await db
        .select({ resetAt: rateLimitBucket.resetAt })
        .from(rateLimitBucket)
        .where(
            and(
                eq(rateLimitBucket.bucket, bucket),
                eq(rateLimitBucket.key, key),
            ),
        );
    const left =
        running === undefined ? 0 : running.resetAt.getTime() - Date.now();
    return Math.max(1, Math.ceil(left / 1000));
}
