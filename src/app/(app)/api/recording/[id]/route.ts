import { type NextRequest, NextResponse } from 'next/server';

import {
    contentDisposition,
    ContentDispositionType,
} from '~/lib/contentDisposition';
import {
    idPathParameterSchema,
    MAX_RECORDING_BYTES,
    parseRouteParameters,
} from '~/lib/schemas/api';
import { recordingCreateProperties } from '~/lib/schemas/sensor';
import { recordingFileName } from '~/lib/sensors/recordingTitle';
import {
    authenticateDevice,
    DEVICE_MISMATCH_MESSAGE,
} from '~/server/api/deviceAuthentication';
import { readBodyWithin, restErrorResponse } from '~/server/api/restRequest';
import { db } from '~/server/db';
import { type ByteRange, findRecordingFile } from '~/server/iot/RecordingFile';
import { recordingStream } from '~/server/iot/recordingStream';
import { caller } from '~/trpc/server';

export async function GET(
    request: NextRequest,
    { params }: RouteContext<'/api/recording/[id]'>,
) {
    const parsed = parseRouteParameters(idPathParameterSchema, await params);
    if (parsed.response) return parsed.response;

    const { id } = parsed.data;
    const recording = await findRecordingFile(id);
    if (recording === null) return recordingMissing(id);

    const { size } = recording;
    const etag = `"${id}-${size}-${recording.createdAt.getTime()}"`;
    const baseHeaders = {
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
        'Content-Disposition': contentDisposition(
            ContentDispositionType.Attachment,
            recordingFileName(recording.fileName),
        ),
        'Content-Type': 'audio/wav',
        ETag: etag,
    };
    if (request.headers.get('if-none-match') === etag) {
        return new Response(null, { headers: baseHeaders, status: 304 });
    }

    const requested = requestedRange(request.headers, etag);
    const range = parseRangeHeader(requested, size);
    if (requested !== null && range === null) {
        return new Response(null, {
            headers: { ...baseHeaders, 'Content-Range': `bytes */${size}` },
            status: 416,
        });
    }
    const sent = range ?? { end: size - 1, start: 0 };
    return new Response(recordingStream(id, sent), {
        headers: {
            ...baseHeaders,
            'Content-Length': String(sent.end - sent.start + 1),
            ...(range !== null && {
                'Content-Range': `bytes ${range.start}-${range.end}/${size}`,
            }),
        },
        status: range === null ? 200 : 206,
    });
}

export async function POST(
    request: NextRequest,
    { params }: RouteContext<'/api/recording/[id]'>,
) {
    const parsed = parseRouteParameters(idPathParameterSchema, await params);
    if (parsed.response) return parsed.response;

    try {
        const device = await authenticateDevice({
            db,
            headers: request.headers,
        });
        if (device.device_id !== parsed.data.id) {
            return NextResponse.json(
                { error: DEVICE_MISMATCH_MESSAGE, status: 403 },
                { status: 403 },
            );
        }
        const result = await caller.recording.createRecording(
            recordingCreateProperties.parse({
                device: { device_id: parsed.data.id },
                recording: await readBodyWithin(request, MAX_RECORDING_BYTES),
            }),
        );

        if (result.status !== 201) {
            return NextResponse.json(result, { status: result.status });
        }
        return new NextResponse(null, { status: result.status });
    } catch (error) {
        return restErrorResponse(error, 'iot.recording.create');
    }
}

function parseRangeHeader(
    header: null | string,
    size: number,
): ByteRange | null {
    if (!header) return null;
    const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
    if (!match) return null;
    const [, rawStart, rawEnd] = match;
    if (rawStart === '' && rawEnd === '') return null;
    let start: number;
    let end: number;
    if (rawStart === '') {
        const suffix = Number(rawEnd);
        if (!Number.isFinite(suffix) || suffix <= 0) return null;
        start = Math.max(0, size - suffix);
        end = size - 1;
    } else {
        start = Number(rawStart);
        end = rawEnd === '' ? size - 1 : Math.min(Number(rawEnd), size - 1);
    }
    return !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        start >= size ||
        start > end
        ? null
        : { end, start };
}

function recordingMissing(id: number): Response {
    return NextResponse.json(
        { error: `Recording id ${id} not found`, status: 404 },
        { status: 404 },
    );
}

function requestedRange(headers: Headers, etag: string): null | string {
    const condition = headers.get('if-range');
    return condition === null || condition === etag
        ? headers.get('range')
        : null;
}
