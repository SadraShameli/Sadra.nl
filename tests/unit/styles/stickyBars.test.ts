import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

import { posixPath } from '~tests/unit/posixPath';

const SOURCE = path.join(process.cwd(), 'src');
const BAR = /(?<!-)\bsticky(?= )[^'"`]*\s-?(?:top|bottom)-/u;
const ROOM = /\[--bars-(?:above|below):|UNDER_HEADER|save-bar/u;

const NEEDS_NO_ROOM: ReadonlyMap<string, string> = new Map([
    ['app/[locale]/(app)/_components/Navbar.tsx', 'SiteChrome, Footer, auth'],
    [
        'app/[locale]/(app)/_components/Recording/HeadphoneStage.tsx',
        'a scene, not a bar',
    ],
    [
        'app/[locale]/(app)/_components/home/about/record/RecordStage.tsx',
        'a scene, not a bar',
    ],
    [
        'app/[locale]/(app)/_components/home/hero/HeroStage.tsx',
        'a scene, not a bar',
    ],
    [
        'app/[locale]/(app)/_components/home/sensor/SensorStage.tsx',
        'a scene, not a bar',
    ],
    [
        'app/[locale]/(dashboard)/_components/DashboardTopbar.tsx',
        'the main part of the dashboard layout',
    ],
    [
        'app/[locale]/(dashboard)/profile/prop-calculator/_components/ResultsBar.tsx',
        'CalculatorInputsForm',
    ],
    [
        'app/[locale]/(dashboard)/profile/trade-checklist/_components/ChecklistFrame.tsx',
        'holds the save bar',
    ],
]);

it('makes room for the focus beside every bar that sticks', () => {
    const files = globSync('**/*.{ts,tsx}', { cwd: SOURCE })
        .map((file) => ({
            file: posixPath(file),
            source: readFileSync(path.join(SOURCE, file), 'utf8'),
        }))
        .filter(({ source }) => BAR.test(source));
    expect(files.length).toBeGreaterThan(NEEDS_NO_ROOM.size);
    expect(
        files
            .filter(
                ({ file, source }) =>
                    !NEEDS_NO_ROOM.has(file) && !ROOM.test(source),
            )
            .map(({ file }) => file),
    ).toEqual([]);
    expect(
        [...NEEDS_NO_ROOM.keys()].filter(
            (known) => !files.some(({ file }) => file === known),
        ),
    ).toEqual([]);
});

it('starts without bars, so a window or a menu inherits none', () => {
    const base = readFileSync(path.join(SOURCE, 'styles', 'base.css'), 'utf8');
    for (const side of ['above', 'below', 'end', 'start']) {
        expect(base).toContain(`--bars-${side}: 0px;`);
    }
    expect(base).toContain('scroll-margin-block');
});
