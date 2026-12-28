import { readdirSync } from 'node:fs';
import path from 'node:path';

import { getRewrittenUrl } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import {
    ADDRESS_WORDS,
    addressTemplates,
    inOwnWords,
    inSharedWords,
} from '~/lib/i18n/addressWords';
import { Locale } from '~/lib/i18n/Locale';
import { hasOwnWords } from '~/lib/i18n/localePath';
import proxy from '~/proxy';

const PAGES = path.join(process.cwd(), 'src', 'app', '[locale]');
const PLAIN_WORD = /^[a-z]+(?:-[a-z]+)*$/u;
const ORIGIN = 'https://sadra.nl';
const MISSING_ADDRESSES: ReadonlySet<string> = new Set([
    '/[...missing]',
    '/missing',
]);

type Folders = typeof ADDRESS_WORDS;

function foldersIn(folders: Folders): readonly Folders[] {
    return [
        folders,
        ...Object.values(folders).flatMap(({ inside }) => foldersIn(inside)),
    ];
}

function pageAddresses(): readonly string[] {
    return readdirSync(PAGES, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.name === 'page.tsx')
        .map((entry) =>
            path
                .relative(PAGES, entry.parentPath)
                .split(path.sep)
                .filter((part) => part !== '' && !part.startsWith('('))
                .map((part) => `/${part}`)
                .join(''),
        )
        .filter((address) => address !== '');
}

describe('the words of an address', () => {
    it('name every page', () => {
        const templates = Object.keys(addressTemplates());
        const pages = pageAddresses().filter(
            (address) => !MISSING_ADDRESSES.has(address),
        );
        expect(pages.length).toBeGreaterThan(50);
        for (const page of pages) expect(templates).toContain(page);
    });

    it('are plain, and each stands for one page of its folder', () => {
        for (const folders of foldersIn(ADDRESS_WORDS)) {
            const words = Object.entries(folders)
                .filter(([shared]) => !shared.startsWith('['))
                .flatMap(([shared, { dutch }]) => [
                    ...new Set([shared, dutch]),
                ]);
            for (const word of words) expect(word).toMatch(PLAIN_WORD);
            expect(new Set(words).size).toBe(words.length);
        }
    });

    it('come back from every Dutch address', () => {
        for (const page of Object.keys(addressTemplates())) {
            expect(inSharedWords(inOwnWords(page, Locale.Dutch))).toBe(page);
        }
    });

    it.each([
        [
            '/profile/lifting/programs/geschiedenis/edit?tab=history#log',
            '/profiel/krachttraining/programma/geschiedenis/bewerken?tab=history#log',
        ],
        [
            '/profile/lifting/exercises/body',
            '/profiel/krachttraining/oefeningen/body',
        ],
        [
            '/profile/prop-calculator/accounts/new',
            '/profiel/prop-calculator/accounts/nieuw',
        ],
        ['/profile/unknown/rules', '/profiel/unknown/rules'],
    ])('leave the name of a record in %s alone', (shared, dutch) => {
        expect(inOwnWords(shared, Locale.Dutch)).toBe(dutch);
        expect(inSharedWords(dutch)).toBe(shared);
        expect(inOwnWords(shared, Locale.English)).toBe(shared);
    });
});

describe('an address with words of another language', () => {
    it.each([
        '/nl/profile/lifting',
        '/nl/profiel/lifting',
        '/nl/legal/terms',
        '/profiel',
        '/en/juridisch/privacybeleid',
    ])('does not exist at %s', (address) => {
        expect(hasOwnWords(address)).toBe(false);
    });

    it.each([
        '/',
        '/nl',
        '/nl/',
        '/NL/contact',
        '/nl/profiel/krachttraining',
        '/nl/profiel/krachttraining/programma/history/bewerken',
        '/nl//evil.example',
        '/en/profile',
        '/profile/lifting/exercises/lichaam',
        '/unknown',
    ])('leaves %s alone', (address) => {
        expect(hasOwnWords(address)).toBe(true);
    });

    it.each([
        ['/nl/legal/privacy', '/nl/missing'],
        ['/nl/profile/lifting', '/nl/missing'],
        ['/profiel', '/en/missing'],
    ])('shows the missing page at %s without a redirect', (address, shown) => {
        const response = proxy(new NextRequest(`${ORIGIN}${address}`));
        expect(getRewrittenUrl(response)).toBe(`${ORIGIN}${shown}`);
        expect(response.headers.get('location')).toBeNull();
    });
});

describe('an address with a broken percent code', () => {
    it.each([
        ['/%E0%A4%A', '/en/missing'],
        ['/en/%E0%A4%A', '/en/missing'],
        ['/en/foo%zz.html', '/en/missing'],
        ['/nl/%E0%A4%A', '/nl/missing'],
        ['/nl/profiel/%', '/nl/missing'],
        ['/profile/resume/%E0%A4%A/pdf', '/en/missing'],
    ])('shows the missing page at %s', (address, shown) => {
        const response = proxy(new NextRequest(`${ORIGIN}${address}`));
        expect(getRewrittenUrl(response)).toBe(`${ORIGIN}${shown}`);
        expect(response.headers.get('location')).toBeNull();
    });

    it('leaves a sound code to the page behind it', () => {
        const response = proxy(new NextRequest(`${ORIGIN}/nl/caf%C3%A9`));
        expect(getRewrittenUrl(response)).not.toBe(`${ORIGIN}/nl/missing`);
    });

    it('has a page with a fixed address, which reads no code', () => {
        expect(pageAddresses()).toContain('/missing');
    });
});
