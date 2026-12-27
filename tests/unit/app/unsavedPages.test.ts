import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, it } from 'vitest';
import { posixPath } from '~tests/unit/posixPath';

const SOURCE_ROOT = path.join(process.cwd(), 'src');
const APP_ROOT = path.join(SOURCE_ROOT, 'app/[locale]');
const IMPORT_SPECIFIER =
    /\bfrom\s+['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/gu;
const ENDINGS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];
const HOLDS_UNSAVED = /\buse(?:BlockNavigationWhile|HoldUnsaved)\(/u;
const GUARDS = new Set(['EditDialogContent.tsx', 'NavigationBlocker.tsx']);

const sources = new Map(
    readdirSync(SOURCE_ROOT, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && /\.tsx?$/u.test(entry.name))
        .map((entry) => path.join(entry.parentPath, entry.name))
        .map((file) => [file, readFileSync(file, 'utf8')]),
);
const importers = importersOf(sources);

function forgetsBy(holder: string, page: string): string {
    if (sources.get(holder)?.includes('useOnDiscard(') === true)
        return 'useOnDiscard';
    const isFresh = usersOf(holder)
        .values()
        .some(
            (file) =>
                sources.get(file)?.includes('<FreshVisit>') === true &&
                usersOf(file).has(page),
        );
    return isFresh ? 'FreshVisit' : 'nothing';
}

function importersOf(
    files: ReadonlyMap<string, string>,
): ReadonlyMap<string, ReadonlySet<string>> {
    const found = new Map<string, Set<string>>();
    for (const [file, source] of files) {
        for (const [, plain, late] of source.matchAll(IMPORT_SPECIFIER)) {
            const target = targetOf(file, plain ?? late ?? '');
            if (target === undefined) continue;
            found.set(
                target,
                (found.get(target) ?? new Set<string>()).add(file),
            );
        }
    }
    return found;
}

function targetOf(file: string, specifier: string): string | undefined {
    if (!/^(?:~\/|\.)/u.test(specifier)) return undefined;
    const base = specifier.startsWith('~/')
        ? path.join(SOURCE_ROOT, specifier.slice(2))
        : path.resolve(path.dirname(file), specifier);
    return ENDINGS.map((ending) => path.normalize(`${base}${ending}`)).find(
        (candidate) => sources.has(candidate),
    );
}

function usersOf(file: string): ReadonlySet<string> {
    const users = new Set([file]);
    for (const user of users) {
        for (const next of importers.get(user) ?? []) users.add(next);
    }
    return users;
}

it('names every page that holds unsaved text and how Discard forgets it', () => {
    const holders = sources
        .entries()
        .filter(
            ([file, source]) =>
                HOLDS_UNSAVED.test(source) && !GUARDS.has(path.basename(file)),
        )
        .map(([file]) => file);
    const pages = holders
        .flatMap((holder) =>
            usersOf(holder)
                .values()
                .filter((file) => path.basename(file) === 'page.tsx')
                .map((page) => {
                    const address = posixPath(
                        path.relative(APP_ROOT, path.dirname(page)),
                    );
                    const name = path.basename(holder, '.tsx');
                    return `${address}: ${name}, ${forgetsBy(holder, page)}`;
                }),
        )
        .toArray()
        .toSorted();
    expect(pages).toEqual([
        '(app)/contact: ContactForm, useOnDiscard',
        '(dashboard)/profile/account: AccountDetailsForm, FreshVisit',
        '(dashboard)/profile/accounting: AccountingDashboard, useOnDiscard',
        '(dashboard)/profile/lifting/log: SetRow, useOnDiscard',
        '(dashboard)/profile/lifting/programs/[slug]/edit: ProgramEditor, FreshVisit',
        '(dashboard)/profile/lifting/programs/[slug]: ProgramDetail, useOnDiscard',
        '(dashboard)/profile/lifting/programs/new: ProgramEditor, FreshVisit',
        '(dashboard)/profile/lifting/settings: LiftingSettingsForm, FreshVisit',
        '(dashboard)/profile/prop-calculator/accounts/[id]/edit: AccountForm, FreshVisit',
        '(dashboard)/profile/prop-calculator/accounts/import: ImportView, FreshVisit',
        '(dashboard)/profile/prop-calculator/accounts/new: AccountForm, FreshVisit',
        '(dashboard)/profile/prop-calculator/accounts/review: WeeklyReviewView, FreshVisit',
        '(dashboard)/profile/prop-calculator/accounts/rulebook: RulebookView, FreshVisit',
        '(dashboard)/profile/resume/cv/[id]: CvEditor, FreshVisit',
        '(dashboard)/profile/resume/cv/new: CvEditor, FreshVisit',
        '(dashboard)/profile/sensor-hub: DevicesPanel, useOnDiscard',
        '(dashboard)/profile/trade-checklist/prep: PrepChecklist, FreshVisit',
        '(dashboard)/profile/trade-checklist: AnalysisReport, FreshVisit',
        '(dashboard)/profile/trade-checklist: WizardStepper, FreshVisit',
        '(dashboard)/profile/trading-plans: PlanEditor, FreshVisit',
    ]);
});
