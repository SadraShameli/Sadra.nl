import 'server-only';
import { milliseconds } from 'date-fns';
import { and, eq, lte } from 'drizzle-orm';

import { db, rateLimitBucket } from '~/server/db';
import { rateLimit } from '~/server/db/schemas/auth';

const LOGIN_COUNT_KEPT_MS = milliseconds({ minutes: 30 });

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
    await db
        .delete(rateLimit)
        .where(lte(rateLimit.lastRequest, Date.now() - LOGIN_COUNT_KEPT_MS));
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
