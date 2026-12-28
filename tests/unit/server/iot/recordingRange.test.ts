import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as getRecordingRoute } from '~/app/(app)/api/recording/[id]/route';

const mocks = vi.hoisted(() => ({
    findRecordingFile: vi.fn(),
    readRecordingBytes: vi.fn(),
}));

vi.mock('~/environment', () => ({ environment: { NODE_ENV: 'test' } }));
vi.mock('~/server/db', () => ({ db: {} }));
vi.mock('~/lib/auth/server', () => ({
    auth: { api: { getSession: vi.fn() } },
}));
vi.mock('~/lib/email', () => ({}));
vi.mock('~/lib/notify', () => ({ scheduleFanOut: vi.fn() }));
vi.mock('~/trpc/server', () => ({ caller: {} }));
vi.mock('~/server/iot/RecordingFile', () => ({
    findRecordingFile: mocks.findRecordingFile,
    readRecordingBytes: mocks.readRecordingBytes,
}));

const PART_BYTES = 1024 * 1024;
const PARTIAL_CONTENT = 206;
const RANGE_NOT_SATISFIABLE = 416;
const NOT_MODIFIED = 304;
const FILE_SIZE = 100;
const CREATED_AT = new Date('2026-01-01T00:00:00Z');
const ETAG = `"7-${FILE_SIZE}-${CREATED_AT.getTime()}"`;

async function requestRange(range: string): Promise<Response> {
    return requestWith({ range });
}

async function requestWith(headers: Record<string, string>): Promise<Response> {
    const request = new NextRequest('http://localhost/api/recording/7', {
        headers,
    });
    return getRecordingRoute(request, { params: Promise.resolve({ id: '7' }) });
}

beforeEach(() => {
    mocks.findRecordingFile.mockReset();
    mocks.findRecordingFile.mockResolvedValue({
        createdAt: CREATED_AT,
        fileName: 'clip.wav',
        size: FILE_SIZE,
    });
    mocks.readRecordingBytes.mockReset();
    mocks.readRecordingBytes.mockImplementation(
        (_id: number, { end, start }: { end: number; start: number }) =>
            Promise.resolve(Buffer.alloc(end - start + 1, 1)),
    );
});

describe('GET /api/recording/[id] ranges', () => {
    it('clamps a range that ends past the file to its last byte', async () => {
        const response = await requestRange('bytes=0-999');
        expect(response.status).toBe(PARTIAL_CONTENT);
        expect(response.headers.get('Content-Range')).toBe(
            `bytes 0-${FILE_SIZE - 1}/${FILE_SIZE}`,
        );
        const body = await response.arrayBuffer();
        expect(body.byteLength).toBe(FILE_SIZE);
    });

    it('rejects a range that starts past the file', async () => {
        const response = await requestRange('bytes=100-199');
        expect(response.status).toBe(RANGE_NOT_SATISFIABLE);
    });

    it('reads only the asked bytes from the database', async () => {
        const response = await requestRange('bytes=10-19');
        await response.arrayBuffer();
        expect(mocks.readRecordingBytes).toHaveBeenCalledExactlyOnceWith(7, {
            end: 19,
            start: 10,
        });
    });

    it('sends nothing again when the browser still has the file', async () => {
        const response = await requestWith({ 'if-none-match': ETAG });
        expect(response.status).toBe(NOT_MODIFIED);
        expect(mocks.readRecordingBytes).not.toHaveBeenCalled();
    });

    it('reads a large file in parts, one after the other', async () => {
        const size = 2.5 * PART_BYTES;
        mocks.findRecordingFile.mockResolvedValue({
            createdAt: CREATED_AT,
            fileName: 'clip.wav',
            size,
        });
        const response = await requestWith({});
        const body = await response.arrayBuffer();
        expect(body.byteLength).toBe(size);
        expect(mocks.readRecordingBytes.mock.calls).toEqual([
            [7, { end: PART_BYTES - 1, start: 0 }],
            [7, { end: 2 * PART_BYTES - 1, start: PART_BYTES }],
            [7, { end: size - 1, start: 2 * PART_BYTES }],
        ]);
    });

    it('reads nothing before somebody asks for it', async () => {
        await requestWith({});
        await Promise.resolve();
        expect(mocks.readRecordingBytes).not.toHaveBeenCalled();
    });

    it('breaks off when the recording is deleted while it is sent', async () => {
        mocks.readRecordingBytes.mockResolvedValue(null);
        const response = await requestWith({});
        await expect(response.arrayBuffer()).rejects.toThrow('was deleted');
    });

    it('sends the whole file when the kept part is of another file', async () => {
        const response = await requestWith({
            'if-range': '"older"',
            range: 'bytes=10-19',
        });
        expect(response.status).toBe(200);
        expect(response.headers.get('Content-Length')).toBe(String(FILE_SIZE));
    });
});
