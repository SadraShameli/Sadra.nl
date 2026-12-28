import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import {
    importSpecifiersOf,
    resolveLocalSpecifier,
} from '~tests/unit/importSpecifiers';
import { posixPath } from '~tests/unit/posixPath';

const SOURCE_ROOT = path.join(process.cwd(), 'src');
const CATALOGS = 'lib/i18n/messages/index.ts';
const CLIENT_HOOKS = 'lib/i18n/useText.ts';
const REACT_TRANSLATIONS = 'next-intl';
const ACTION_DIRECTIVE = /^\s*['"]use server['"]/u;
const REPORT_LIBRARY = '@sentry/nextjs';
const REPORT_LOADER = 'lib/observability/browser-sentry.ts';
const VISITOR_PAGES =
    /^(?:app\/global-error|app\/\[locale\]\/(?!\(dashboard\))(?:.*\/)?(?:error|layout|not-found|page)|instrumentation-client)\.tsx?$/u;
const DASHBOARD_PAGES =
    /^app\/\[locale\]\/\(dashboard\)\/(?:.*\/)?(?:error|layout|not-found|page)\.tsx?$/u;
const CHART_LIBRARY = /^recharts(?:\/|$)/u;
const LATE_LIBRARIES =
    /^(?:@hookform\/resolvers|@sentry\/|@tanstack\/react-query|@trpc\/client|better-auth|framer-motion|lenis|react-day-picker|recharts|superjson|three|zod|zxcvbn)(?!.*\.css$)(?:\/|$)/u;
const CLIENT_DIRECTIVE = /^\s*['"]use client['"]/u;
const SERVER_ENTRY =
    /^app\/.*\/(?:default|layout|not-found|page|route|sitemap)\.tsx?$/u;

const SERVER_START =
    /^(?:app\/(?:.*\/)?(?:apple-icon|default|icon|layout|loading|manifest|not-found|opengraph-image|page|robots|route|sitemap|template)|instrumentation|proxy)\.tsx?$/u;
const VALUE_IMPORT =
    /^import\s+(?!type\s)(?<clause>[^'"]*?)\s+from\s+'(?<from>[^']+)'/gmu;
const NAMED_EXPORT =
    /^export\s+(?<clause>\{[^}]*\})\s+from\s+'(?<from>[^']+)'/gmu;
const NAMES_IN_BRACES = /\{(?<names>[^}]*)\}/u;
const PASCAL_CASE = /^[A-Z][A-Z\d]*[a-z]/u;

interface NamedEdge {
    readonly local: string;
    readonly shared: string;
    readonly target: string;
}

const importsOf = new Map<string, readonly string[]>();
const firstLoadOf = new Map<string, readonly string[]>();
const packagesOf = new Map<string, readonly string[]>();
const actionFiles = new Set<string>();
const clientFiles = new Set<string>();
const sources = new Map<string, string>();

function isClient(file: string): boolean {
    return clientFiles.has(file);
}

function sourcePath(file: string): string {
    return posixPath(path.relative(SOURCE_ROOT, file));
}

function valueImportsOf(file: string): readonly string[] {
    return importsOf.get(file) ?? [];
}

const sourceNames = globSync('**/*.{ts,tsx}', { cwd: SOURCE_ROOT });

for (const name of sourceNames) {
    const file = path.join(SOURCE_ROOT, name);
    const source = readFileSync(file, 'utf8');
    sources.set(file, source);
    if (CLIENT_DIRECTIVE.test(source)) clientFiles.add(file);
    if (ACTION_DIRECTIVE.test(source)) actionFiles.add(file);
    const values = importSpecifiersOf(file, source).filter(
        ({ isTypeOnly }) => !isTypeOnly,
    );
    const localFiles = (specifiers: typeof values) =>
        specifiers.flatMap(({ specifier }) => {
            const target = resolveLocalSpecifier(file, specifier, SOURCE_ROOT);
            return target === null ? [] : [target];
        });
    const atOnce = values.filter(({ isLate }) => !isLate);
    importsOf.set(file, localFiles(values));
    firstLoadOf.set(file, localFiles(atOnce));
    packagesOf.set(
        file,
        atOnce.map(({ specifier }) => specifier),
    );
}

function chainsTo(
    target: string,
    entries: Iterable<string>,
    isBoundary: (file: string) => boolean,
): string[] {
    const cameFrom = new Map<string, null | string>();
    const queue = [...entries];
    for (const entry of queue) cameFrom.set(entry, null);
    const chains: string[] = [];
    for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
        if (isBoundary(file)) continue;
        for (const next of valueImportsOf(file)) {
            if (next === target) {
                const chain = [target];
                for (
                    let step: null | string = file;
                    step !== null;
                    step = cameFrom.get(step) ?? null
                ) {
                    chain.push(step);
                }
                chains.push(
                    chain
                        .toReversed()
                        .map((step) => sourcePath(step))
                        .join(' > '),
                );
            } else if (!cameFrom.has(next)) {
                cameFrom.set(next, file);
                queue.push(next);
            }
        }
    }
    return chains;
}

function filesLoadedAtOnce(
    pagesAt: RegExp,
): ReadonlyMap<string, null | string> {
    const pages = importsOf
        .keys()
        .filter((file) => pagesAt.test(sourcePath(file)))
        .toArray();
    const entries = new Set(pages.filter((file) => isClient(file)));
    const onServer = pages.filter((file) => !isClient(file));
    const seen = new Set(onServer);
    for (let file = onServer.pop(); file !== undefined; file = onServer.pop()) {
        for (const next of valueImportsOf(file)) {
            if (isClient(next)) entries.add(next);
            else if (!seen.has(next)) {
                seen.add(next);
                onServer.push(next);
            }
        }
    }
    const cameFrom = new Map<string, null | string>();
    for (const entry of entries) cameFrom.set(entry, null);
    const queue = [...entries];
    for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
        if (actionFiles.has(file)) continue;
        for (const next of firstLoadOf.get(file) ?? []) {
            if (cameFrom.has(next)) continue;
            cameFrom.set(next, file);
            queue.push(next);
        }
    }
    return cameFrom;
}

function comesFromClient(file: string, name: string): boolean {
    if (isClient(file)) return true;
    const edge = namedEdgesOf(file, NAMED_EXPORT).find(
        ({ local }) => local === name,
    );
    return edge !== undefined && comesFromClient(edge.target, edge.shared);
}

function filesDrawnOnServer(): ReadonlySet<string> {
    const found = new Set(
        importsOf
            .keys()
            .filter(
                (file) =>
                    actionFiles.has(file) ||
                    (SERVER_START.test(sourcePath(file)) && !isClient(file)),
            ),
    );
    for (const file of found) {
        for (const next of valueImportsOf(file)) {
            if (!isClient(next)) found.add(next);
        }
    }
    return found;
}

function isReadAsValue(name: string, file: string): boolean {
    return (
        !PASCAL_CASE.test(name) ||
        new RegExp(
            String.raw`(?<![<\w/.])${name}[.(\[]|\bObject\.\w+\(${name}\b`,
            'u',
        ).test(sources.get(file) ?? '')
    );
}

function namesIn(clause: string): readonly string[] {
    const inBraces = NAMES_IN_BRACES.exec(clause)?.groups?.names ?? '';
    const whole = clause
        .replace(NAMES_IN_BRACES, '')
        .split(',')
        .map((name) => name.trim())
        .filter((name) => name !== '')
        .map((name) => (name.includes(' as ') ? name : `default as ${name}`));
    return [...whole, ...inBraces.split(',').map((name) => name.trim())];
}

function namedEdgesOf(file: string, pattern: RegExp): readonly NamedEdge[] {
    return (sources.get(file) ?? '')
        .matchAll(pattern)
        .flatMap(({ groups }) => {
            const target = resolveLocalSpecifier(
                file,
                groups?.from ?? '',
                SOURCE_ROOT,
            );
            if (target === null) return [];
            return namesIn(groups?.clause ?? '')
                .filter((name) => name !== '' && !name.startsWith('type '))
                .map((name) => {
                    const [shared = name, local = shared] = name.split(' as ');
                    return { local, shared, target };
                });
        })
        .toArray();
}

describe('the client boundary', () => {
    it('reads no value on the server from a file that only the browser runs', () => {
        const files = filesDrawnOnServer();
        expect(files.size).toBeGreaterThan(500);
        const misread = [...files].flatMap((file) =>
            namedEdgesOf(file, VALUE_IMPORT)
                .filter(
                    ({ local, shared, target }) =>
                        isReadAsValue(local, file) &&
                        comesFromClient(target, shared),
                )
                .map(({ local }) => `${sourcePath(file)}: ${local}`),
        );
        expect(misread).toEqual([]);
    });

    it('loads the error reports only through the file that starts them', () => {
        const clientEntries = new Set([
            ...clientFiles,
            path.join(SOURCE_ROOT, 'instrumentation-client.ts'),
        ]);
        const reached = new Set(clientEntries);
        const queue = [...clientEntries];
        for (
            let file = queue.shift();
            file !== undefined;
            file = queue.shift()
        ) {
            if (actionFiles.has(file)) continue;
            for (const next of valueImportsOf(file)) {
                if (reached.has(next)) continue;
                reached.add(next);
                queue.push(next);
            }
        }
        expect(
            [...reached]
                .filter(
                    (file) =>
                        !actionFiles.has(file) &&
                        packagesOf.get(file)?.includes(REPORT_LIBRARY),
                )
                .map((file) => sourcePath(file)),
        ).toEqual([REPORT_LOADER]);
    });

    it.each([
        ['heavy libraries', 'a visitor page', VISITOR_PAGES, LATE_LIBRARIES],
        ['the chart library', 'the dashboard', DASHBOARD_PAGES, CHART_LIBRARY],
    ])('keeps %s out of the first load of %s', (_what, _where, pages, late) => {
        const files = filesLoadedAtOnce(pages);
        expect(files.size).toBeGreaterThan(100);
        const loaded = files
            .entries()
            .flatMap(([file, from]) =>
                (packagesOf.get(file) ?? [])
                    .filter((name) => late.test(name))
                    .map(
                        (name) =>
                            `${from === null ? '' : `${sourcePath(from)} > `}${sourcePath(file)} > ${name}`,
                    ),
            )
            .toArray();
        expect(loaded).toEqual([]);
    });

    it('keeps the React half of next-intl out of the command line', () => {
        const commandFiles = importsOf
            .keys()
            .filter((file) => sourcePath(file).startsWith('cli/'))
            .toArray();
        const reached = new Set(commandFiles);
        const queue = [...commandFiles];
        for (
            let file = queue.shift();
            file !== undefined;
            file = queue.shift()
        ) {
            if (isClient(file)) continue;
            for (const next of valueImportsOf(file)) {
                if (reached.has(next)) continue;
                reached.add(next);
                queue.push(next);
            }
        }
        expect(commandFiles.length).toBeGreaterThan(10);
        expect(reached.size).toBeGreaterThan(commandFiles.length);
        expect(
            [...reached]
                .filter((file) => !isClient(file))
                .filter((file) =>
                    importSpecifiersOf(file).some(
                        ({ isTypeOnly, specifier }) =>
                            !isTypeOnly && specifier === REACT_TRANSLATIONS,
                    ),
                )
                .map((file) => sourcePath(file)),
        ).toEqual([]);
    });

    it('keeps the full catalogs of both languages out of every browser bundle', () => {
        expect(
            chainsTo(path.join(SOURCE_ROOT, CATALOGS), clientFiles, (file) =>
                actionFiles.has(file),
            ),
        ).toEqual([]);
    });

    it('never calls a client text hook from a server component', () => {
        const entries = importsOf
            .keys()
            .filter(
                (file) =>
                    SERVER_ENTRY.test(sourcePath(file)) && !isClient(file),
            )
            .toArray();
        expect(entries.length).toBeGreaterThan(50);
        expect(
            chainsTo(path.join(SOURCE_ROOT, CLIENT_HOOKS), entries, isClient),
        ).toEqual([]);
    });
});
