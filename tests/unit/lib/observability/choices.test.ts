import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, it } from 'vitest';

import { addressTemplates } from '~/lib/i18n/addressWords';
import { CHOICES } from '~/lib/observability/choices';
import { cleanAddress } from '~/lib/observability/scrub';
import { routes } from '~/lib/site/routes';

import { posixPath } from '~tests/unit/posixPath';

const APP = path.join(process.cwd(), 'src', 'app');
const ROUTE = /(?:^|\/)(?:opengraph-image\.tsx|page\.tsx|route\.tsx?)$/u;

it('knows every page and door of the site, so that a report can name them', async () => {
    const files = await readdir(APP, { recursive: true });
    const places = files
        .map((file) => posixPath(file))
        .filter((file) => ROUTE.test(file))
        .map((file) => `/${path.posix.dirname(file)}`);

    expect(places.length).toBeGreaterThan(80);
    for (const place of [
        ...places,
        ...Object.values(addressTemplates()).flatMap((own) =>
            Object.entries(own).map(([locale, page]) => `/${locale}${page}`),
        ),
    ]) {
        expect(cleanAddress(place, CHOICES.addressWords)).toBe(place);
    }
});

it.each([
    routes.lifting.exercise('noors-own-press'),
    routes.lifting.program('strong-by-summer'),
])('hides the name that a person gave: %s', (address) => {
    expect(cleanAddress(address, CHOICES.addressWords)).toBe(
        address.replace(/[^/]+$/u, '*'),
    );
});
