import type { ReactNode } from 'react';

import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    generateStaticParams,
    GET,
} from '~/app/opengraph-image/[locale]/route';
import { type Locale, LOCALES } from '~/lib/i18n/Locale';
import { siteContent } from '~/lib/site/content';
import { buildPublicPageMetadata } from '~/lib/site/metadata';
import { routes } from '~/lib/site/routes';

const drawn = vi.hoisted(() => ({ cards: [] as ReactNode[] }));

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));
vi.mock('next/og', () => ({
    ImageResponse: class {
        constructor(card: ReactNode) {
            drawn.cards.push(card);
        }

        arrayBuffer() {
            return Promise.resolve(new ArrayBuffer(1));
        }
    },
}));
vi.mock('~/lib/i18n/textIn', () => ({
    textIn: (locale: Locale) => ({ t: () => `job title in ${locale}` }),
}));

function pictureIn(locale: string): Promise<Response> {
    return GET(new Request('https://example.test'), {
        params: Promise.resolve({ locale }),
    });
}

beforeEach(() => {
    drawn.cards.length = 0;
});

describe('the share picture', () => {
    it.each(LOCALES)('of a page in %s is that of the language', (locale) => {
        const { openGraph, twitter } = buildPublicPageMetadata({
            canonical: routes.contact,
            description: 'About this page',
            locale,
            title: 'A page',
        });
        const picture = {
            alt: `${siteContent.metaTitle}: job title in ${locale}`,
            url: `/opengraph-image/${locale}`,
        };
        expect(openGraph?.images).toEqual([expect.objectContaining(picture)]);
        expect(twitter?.images).toEqual([expect.objectContaining(picture)]);
    });

    it.each(LOCALES)('carries the words of %s', async (locale) => {
        const response = await pictureIn(locale);
        expect(response.headers.get('content-type')).toBe('image/png');
        expect(drawn.cards).toHaveLength(1);
        expect(renderToStaticMarkup(drawn.cards[0])).toContain(
            `job title in ${locale}`,
        );
    });

    it('exists for the languages of the site only', async () => {
        expect(generateStaticParams()).toEqual(
            LOCALES.map((locale) => ({ locale })),
        );
        await expect(pictureIn('de')).rejects.toThrow('404');
        expect(drawn.cards).toEqual([]);
    });
});
