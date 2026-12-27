import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import config from '../../vitest.config';
import { posixPath } from './posixPath';

const BROWSER_TESTS = 'tests/e2e/';
const PLAYWRIGHT = 'playwright';
const PROJECT_FLAG = /--project[= ](\S+)/g;
const SCANNED_ROOTS = ['scripts', 'src', 'tests'] as const;
const TEST_FILES = '**/*.{spec,test}.{js,jsx,ts,tsx}';

const patternsSchema = z.array(z.string());

const { exclude, projects } = z
    .object({
        test: z.object({
            exclude: patternsSchema,
            projects: z.array(
                z.object({
                    test: z.object({
                        exclude: patternsSchema.default([]),
                        include: patternsSchema,
                        name: z.string(),
                    }),
                }),
            ),
        }),
    })
    .parse(config).test;

const { scripts } = z
    .object({ scripts: z.record(z.string(), z.string()) })
    .parse(JSON.parse(readFileSync('package.json', 'utf8')));

const files = SCANNED_ROOTS.flatMap((root) =>
    globSync(TEST_FILES, { cwd: root }).map((file) =>
        posixPath(path.join(root, file)),
    ),
);

function matchesAny(file: string, patterns: readonly string[]): boolean {
    return patterns.some((pattern) => path.matchesGlob(file, pattern));
}

function projectsOf(script: string): string[] {
    return (scripts[script] ?? '')
        .matchAll(PROJECT_FLAG)
        .map(([, name = '']) => name)
        .toArray();
}

function runnersOf(file: string): string[] {
    const reached = projects
        .filter(
            ({ test }) =>
                matchesAny(file, test.include) &&
                !matchesAny(file, [...exclude, ...test.exclude]),
        )
        .map(({ test }) => test.name);
    return file.startsWith(BROWSER_TESTS) ? [...reached, PLAYWRIGHT] : reached;
}

describe('the test projects', () => {
    it('reach every test file exactly once', () => {
        const wrong = files
            .map((file) => ({ file, runners: runnersOf(file) }))
            .filter(({ runners }) => runners.length !== 1);
        expect(wrong).toEqual([]);
    });

    it('each reach at least one file, so an empty listing never passes', () => {
        const reached = new Set(files.flatMap((file) => runnersOf(file)));
        expect(files.length).toBeGreaterThan(500);
        expect([...reached].toSorted()).toEqual(
            [...projects.map(({ test }) => test.name), PLAYWRIGHT].toSorted(),
        );
    });

    it('are each run by exactly one script', () => {
        const run = [...projectsOf('test'), ...projectsOf('test:integration')];
        expect(run.toSorted()).toEqual(
            projects.map(({ test }) => test.name).toSorted(),
        );
        expect(projectsOf('test:watch')).toEqual(projectsOf('test'));
    });

    it('keep the browser and the integration tests out of the test script', () => {
        expect(projectsOf('test')).toEqual(['unit', 'dom']);
    });
});
