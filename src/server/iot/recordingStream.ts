import 'server-only';

import { type ByteRange, readRecordingBytes } from './RecordingFile';

const PART_BYTES = 1024 * 1024;

export function recordingStream(
    id: number,
    { end, start }: ByteRange,
): ReadableStream<Uint8Array> {
    let next = start;
    return new ReadableStream(
        {
            async pull(controller) {
                if (next > end) {
                    controller.close();
                    return;
                }
                const part = {
                    end: Math.min(end, next + PART_BYTES - 1),
                    start: next,
                };
                const bytes = await readRecordingBytes(id, part);
                if (bytes === null)
                    throw new Error(
                        `Recording ${id} was deleted while it was sent`,
                    );
                next = part.end + 1;
                controller.enqueue(bytes);
            },
        },
        { highWaterMark: 0 },
    );
}
