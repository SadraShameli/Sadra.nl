import { gzipSync } from 'bun';
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { z } from 'zod';

const ALLOWED_GROWTH = 1.05;
const BUILD = path.join(process.cwd(), '.next');
const MANIFEST = 'page_client-reference-manifest.js';
const PAGES = path.join(BUILD, 'server', 'app', '[locale]');
const SAVED = path.join(import.meta.dir, 'pageWeight.json');

const buildSchema = z.object({ rootMainFiles: z.array(z.string()) });
const pageSchema = z.object({
    entryJSFiles: z.record(z.string(), z.array(z.string())),
});
const weightsSchema = z.record(z.string(), z.number());

const fileWeights = new Map<string, number>();

function filesOf(manifest: string): readonly string[] {
    const context: Record<string, unknown> = {};
    context.globalThis = context;
    vm.runInNewContext(readFileSync(manifest, 'utf8'), context);
    const [page] = Object.values(
        z.record(z.string(), pageSchema).parse(context.__RSC_MANIFEST),
    );
    return Object.values(page?.entryJSFiles ?? {}).flat();
}

function weightOf(file: string): number {
    const known = fileWeights.get(file);
    if (known !== undefined) return known;
    const weight = gzipSync(readFileSync(path.join(BUILD, file))).length;
    fileWeights.set(file, weight);
    return weight;
}

if (!existsSync(PAGES)) {
    console.error('There is no build to weigh. Run bun run build first.');
    process.exit(1);
}

const { rootMainFiles } = buildSchema.parse(
    JSON.parse(readFileSync(path.join(BUILD, 'build-manifest.json'), 'utf8')),
);
const weights = Object.fromEntries(
    globSync(`**/${MANIFEST}`, { cwd: PAGES })
        .toSorted()
        .map((manifest) => {
            const files = new Set(
                [
                    ...rootMainFiles,
                    ...filesOf(path.join(PAGES, manifest)),
                ].filter((file) => file.endsWith('.js')),
            );
            const bytes = [...files].reduce(
                (total, file) => total + weightOf(file),
                0,
            );
            return [path.dirname(manifest), Math.round(bytes / 1024)];
        }),
);

if (process.argv.includes('--save')) {
    writeFileSync(SAVED, `${JSON.stringify(weights, null, 4)}\n`);
    console.log(`Saved the sizes of ${Object.keys(weights).length} pages.`);
} else if (existsSync(SAVED)) {
    const saved = weightsSchema.parse(JSON.parse(readFileSync(SAVED, 'utf8')));
    const grown = Object.entries(weights).filter(
        ([page, weight]) =>
            weight > (saved[page] ?? Number.POSITIVE_INFINITY) * ALLOWED_GROWTH,
    );
    for (const [page, weight] of grown)
        console.error(`${page}: ${saved[page]} to ${weight} kB`);
    console.log(
        `${Object.keys(weights).length} pages weighed, ${grown.length} grew by more than 5%.`,
    );
    if (grown.length > 0) process.exitCode = 1;
} else {
    console.error('No sizes are saved yet. Run bun run weight:save first.');
    process.exitCode = 1;
}
