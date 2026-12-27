import FileSystemCache from 'next/dist/server/lib/incremental-cache/file-system-cache';
import { randomUUID } from 'node:crypto';
import {
    mkdir,
    readdir,
    readFile,
    rename,
    rm,
    stat,
    utimes,
    writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { z } from 'zod';

type Found = Awaited<ReturnType<FileSystemCache['get']>>;
type Image = Extract<
    NonNullable<Found>['value'],
    { readonly upstreamEtag: string }
>;
type Reading = Parameters<FileSystemCache['get']>;
type Writing = Parameters<FileSystemCache['set']>;

const IMAGE_KIND = 'IMAGE';
const LARGEST_FOLDER_BYTES = 512 * 1024 ** 2;
const UNUSED_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

const storedImageSchema = z.object({
    buffer: z
        .instanceof(Uint8Array)
        .transform((bytes) =>
            Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength),
        ),
    etag: z.string(),
    extension: z.string(),
    lastModified: z.number(),
    revalidate: z.number().optional(),
    upstreamEtag: z.string(),
});

export default class ImageCache extends FileSystemCache {
    override get(...[key, context]: Reading): Promise<Found> {
        const kind: string = context.kind;
        return kind === IMAGE_KIND ? readImage(key) : super.get(key, context);
    }

    override set(...[key, value, context]: Writing): Promise<void> {
        return isImage(value)
            ? writeImage(key, value)
            : super.set(key, value, context);
    }
}

function imagePath(key: string): string {
    return path.join(path.dirname(process.execPath), 'image-cache', key);
}

function isImage(value: unknown): value is Image {
    return (
        typeof value === 'object' &&
        value !== null &&
        'kind' in value &&
        value.kind === IMAGE_KIND
    );
}

async function readImage(key: string): Promise<Found> {
    const file = imagePath(key);
    const stored: unknown = deserialize(await readFile(file));
    const now = new Date();
    await utimes(file, now, now).catch(() => null);
    const { lastModified, ...image } = storedImageSchema.parse(stored);
    const value: unknown = { ...image, kind: IMAGE_KIND };
    return isImage(value) ? { lastModified, value } : null;
}

async function removeUnused(folder: string): Promise<void> {
    const oldest = Date.now() - UNUSED_AFTER_MS;
    const names = await readdir(folder);
    const files = await Promise.all(
        names.map(async (name) => {
            const file = path.join(folder, name);
            const found = await stat(file).catch(() => null);
            return found && { file, size: found.size, usedAt: found.mtimeMs };
        }),
    );
    const lastUsedFirst = files
        .filter((file) => file !== null)
        .toSorted((left, right) => right.usedAt - left.usedAt);
    let total = 0;
    for (const { file, size, usedAt } of lastUsedFirst) {
        total += size;
        if (usedAt < oldest || total > LARGEST_FOLDER_BYTES)
            await rm(file, { force: true });
    }
}

async function writeImage(key: string, image: Image): Promise<void> {
    const { buffer, etag, extension, revalidate, upstreamEtag } = image;
    const target = imagePath(key);
    const unfinished = `${target}.${randomUUID()}`;
    await mkdir(path.dirname(target), { recursive: true });
    try {
        await writeFile(
            unfinished,
            serialize({
                buffer,
                etag,
                extension,
                lastModified: Date.now(),
                revalidate,
                upstreamEtag,
            }),
        );
        await rename(unfinished, target);
    } catch (error) {
        await rm(unfinished, { force: true });
        throw error;
    }
    await removeUnused(path.dirname(target));
}
