import {
    mkdtemp,
    readdir,
    rm,
    truncate,
    utimes,
    writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { CacheFs } from 'next/dist/shared/lib/utils';
import { afterAll, expect, it, vi } from 'vitest';

import ImageCache from '~/server/ImageCache';

type Reading = Parameters<ImageCache['get']>;
type Writing = Parameters<ImageCache['set']>;

const KEY = 'photo';
const READ = { isFallback: false, kind: 'IMAGE' } as unknown as Reading[1];
const WRITE: Writing[2] = {
    cacheControl: { expire: undefined, revalidate: 60 },
};

const folder = await mkdtemp(path.join(tmpdir(), 'image-cache-'));
const stored = path.join(folder, 'image-cache');
vi.spyOn(process, 'execPath', 'get').mockReturnValue(path.join(folder, 'site'));

afterAll(async () => {
    vi.restoreAllMocks();
    await rm(folder, { recursive: true });
});

function image(text: string): Writing[1] {
    return {
        buffer: Buffer.from(text),
        etag: 'etag',
        extension: 'avif',
        kind: 'IMAGE',
        revalidate: 60,
        upstreamEtag: 'upstream',
    } as unknown as Writing[1];
}

function newCache(): ImageCache {
    const fs: CacheFs = {
        existsSync: vi.fn(),
        mkdir: vi.fn(),
        readFile: vi.fn(),
        readFileSync: vi.fn(),
        stat: vi.fn(),
        writeFile: vi.fn(),
    };
    return new ImageCache({
        _requestHeaders: {},
        dev: false,
        flushToDisk: false,
        fs,
        revalidatedTags: [],
        serverDistDir: folder,
    });
}

it('gives a stored image back after a restart', async () => {
    await newCache().set(KEY, image('bytes'), WRITE);
    const found = await newCache().get(KEY, READ);
    expect(found?.value).toEqual(image('bytes'));
    expect(found?.lastModified).toBeTypeOf('number');
});

it('replaces an image and leaves no unfinished file', async () => {
    const cache = newCache();
    await cache.set(KEY, image('old'), WRITE);
    await cache.set(KEY, image('new'), WRITE);
    expect(await readdir(stored)).toEqual([KEY]);
    const found = await cache.get(KEY, READ);
    expect(found?.value).toEqual(image('new'));
});

it('rejects a damaged file, which Next.js takes as a miss', async () => {
    const cache = newCache();
    await cache.set(KEY, image('bytes'), WRITE);
    await writeFile(path.join(stored, KEY), 'damaged');
    await expect(cache.get(KEY, READ)).rejects.toThrow();
});

it('removes images that nobody asked for in a month', async () => {
    const cache = newCache();
    await cache.set('forgotten', image('old'), WRITE);
    const longAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    await utimes(path.join(stored, 'forgotten'), longAgo, longAgo);
    await cache.set(KEY, image('new'), WRITE);
    expect(await readdir(stored)).toEqual([KEY]);
});

it('keeps an old image that is still asked for', async () => {
    const cache = newCache();
    await cache.set('daily', image('daily'), WRITE);
    const longAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    await utimes(path.join(stored, 'daily'), longAgo, longAgo);
    await cache.get('daily', READ);
    await cache.set(KEY, image('new'), WRITE);
    expect(await readdir(stored)).toHaveLength(2);
});

it('removes the images used longest ago once the folder is full', async () => {
    const cache = newCache();
    await cache.set('large', image('large'), WRITE);
    const large = path.join(stored, 'large');
    await truncate(large, 513 * 1024 ** 2);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await utimes(large, yesterday, yesterday);
    await cache.set(KEY, image('newer'), WRITE);
    const kept = await readdir(stored);
    expect(kept).toContain(KEY);
    expect(kept).not.toContain('large');
});
