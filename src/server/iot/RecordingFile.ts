import 'server-only';
import { eq, sql } from 'drizzle-orm';

import { db } from '~/server/db';
import { recording } from '~/server/db/schemas/iot';

export interface ByteRange {
    readonly end: number;
    readonly start: number;
}

export interface RecordingFileFacts {
    readonly createdAt: Date;
    readonly fileName: string;
    readonly size: number;
}

export async function findRecordingFile(
    id: number,
): Promise<null | RecordingFileFacts> {
    const [facts] = await db
        .select({
            createdAt: recording.created_at,
            fileName: recording.file_name,
            size: sql<number>`octet_length(${recording.file})`.as('size'),
        })
        .from(recording)
        .where(eq(recording.id, id));
    return facts ?? null;
}

export async function readRecordingBytes(
    id: number,
    { end, start }: ByteRange,
): Promise<Buffer | null> {
    const length = end - start + 1;
    const [part] = await db
        .select({
            bytes: sql<Buffer>`substring(${recording.file} from ${start + 1}::int for ${length}::int)`.as(
                'bytes',
            ),
        })
        .from(recording)
        .where(eq(recording.id, id));
    return part?.bytes ?? null;
}
