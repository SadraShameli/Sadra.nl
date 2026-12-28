import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, it } from 'vitest';
import {
    importSpecifiersOf,
    resolveLocalSpecifier,
} from '~tests/unit/importSpecifiers';
import { posixPath } from '~tests/unit/posixPath';

const SOURCE = path.join(process.cwd(), 'src');
const FRAME = [
    'instrumentation-client.ts',
    'app/global-error.tsx',
    'app/[locale]/layout.tsx',
    'app/[locale]/not-found.tsx',
    'app/[locale]/(dashboard)/layout.tsx',
    'app/[locale]/(dashboard)/profile/layout.tsx',
    'app/[locale]/(dashboard)/profile/error.tsx',
    'app/[locale]/(dashboard)/profile/not-found.tsx',
];
const SCHEMA_LIBRARY = /^(?:zod|@hookform\/resolvers)(?:\/|$)/u;
const FOR_BROWSER = /^\s*'use client'/u;
const SHOWN_ISSUES = /\berror\??\.issues\b/u;
const LOADED_WORDS =
    /from '~\/lib\/zodResolver'|import '~\/lib\/plainZodWords'/u;

interface Visit {
    readonly file: string;
    readonly isInBrowser: boolean;
}

function browserFilesOf(entries: readonly string[]): ReadonlySet<string> {
    const queue: Visit[] = entries.map((entry) => ({
        file: path.join(SOURCE, entry),
        isInBrowser: !entry.startsWith('app/'),
    }));
    const seen = new Set<string>();
    const found = new Set<string>();
    for (
        let visit = queue.shift();
        visit !== undefined;
        visit = queue.shift()
    ) {
        const source = readFileSync(visit.file, 'utf8');
        const isInBrowser = visit.isInBrowser || FOR_BROWSER.test(source);
        const key = `${visit.file} ${String(isInBrowser)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (isInBrowser) found.add(visit.file);
        for (const reference of importSpecifiersOf(visit.file, source)) {
            if (reference.isTypeOnly || (reference.isLate && isInBrowser))
                continue;
            const file = resolveLocalSpecifier(
                visit.file,
                reference.specifier,
                SOURCE,
            );
            if (file !== null && (isInBrowser || file.endsWith('.tsx')))
                queue.push({ file, isInBrowser });
        }
    }
    return found;
}

function named(file: string): string {
    return posixPath(path.relative(SOURCE, file));
}

it('keeps the schema library out of what every dashboard page loads', () => {
    const files = [...browserFilesOf(FRAME)];
    expect(files.map(named)).toContain('trpc/browserClient.ts');
    expect(
        files
            .filter((file) =>
                importSpecifiersOf(file).some(
                    ({ isLate, isTypeOnly, specifier }) =>
                        !isLate &&
                        !isTypeOnly &&
                        SCHEMA_LIBRARY.test(specifier),
                ),
            )
            .map(named),
    ).toEqual([]);
});

it('loads the words of the schema library wherever its answers are shown', () => {
    const files = globSync('**/*.{ts,tsx}', { cwd: SOURCE }).map((name) => ({
        name: posixPath(name),
        source: readFileSync(path.join(SOURCE, name), 'utf8'),
    }));
    expect(
        files
            .filter(({ source }) =>
                source.includes("from '@hookform/resolvers/zod'"),
            )
            .map(({ name }) => name),
    ).toEqual(['lib/zodResolver.ts']);
    expect(
        files
            .filter(
                ({ name, source }) =>
                    name.startsWith('app/[locale]/') &&
                    SHOWN_ISSUES.test(source) &&
                    !LOADED_WORDS.test(source),
            )
            .map(({ name }) => name),
    ).toEqual([]);
});
