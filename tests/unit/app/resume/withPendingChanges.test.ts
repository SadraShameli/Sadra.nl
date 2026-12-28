import { describe, expect, it } from 'vitest';

import { withPendingChanges } from '~/app/[locale]/(dashboard)/profile/resume/_components/withPendingChanges';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

const TEXT = textIn(Locale.English, 'resume.documents');
const NOTHING = { deleted: [], deletedLanguages: [], duplicated: [] };
const DOCUMENTS = [
    {
        id: 'pair',
        versions: [
            { id: 'en', title: 'Developer' },
            { id: 'nl', title: 'Ontwikkelaar' },
        ],
    },
    { id: 'single', versions: [{ id: 'one', title: 'Designer' }] },
];

function titlesOf(
    changes: Partial<Parameters<typeof withPendingChanges>[2]>,
): string[][] {
    return withPendingChanges(TEXT, DOCUMENTS, {
        ...NOTHING,
        ...changes,
    }).map(({ versions }) => versions.map(({ title }) => title));
}

describe('the changes to resume documents that still run', () => {
    it('take a document away with all its languages', () => {
        expect(titlesOf({ deleted: [{ id: 'nl' }] })).toEqual([
            ['Designer'],
        ]);
    });

    it('take one language away and leave the other', () => {
        expect(titlesOf({ deletedLanguages: [{ id: 'nl' }] })).toEqual(
            [['Developer'], ['Designer']],
        );
    });

    it('add a copy below for every press, locked until it is stored', () => {
        const shown = withPendingChanges(TEXT, DOCUMENTS, {
            ...NOTHING,
            duplicated: [{ id: 'one' }, { id: 'one' }],
        });
        expect(shown.map(({ isPending }) => isPending)).toEqual([
            false,
            false,
            true,
            true,
        ]);
        expect(shown.at(-1)?.versions[0]?.title).toBe('Designer (copy)');
        expect(new Set(shown.map(({ id }) => id)).size).toBe(4);
    });
});
