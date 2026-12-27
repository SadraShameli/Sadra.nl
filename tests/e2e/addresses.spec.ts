import {
    type APIRequestContext,
    expect,
    type Page,
    test,
} from '@playwright/test';

import { inOwnWords } from '~/lib/i18n/addressWords';
import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { localizedPath, splitLocale } from '~/lib/i18n/localePath';
import { isPrivatePath } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';

import { signInAsRoot } from './support/rootSession';
import { openPage, PRIVATE_ROUTES, PUBLIC_ROUTES } from './support/sitePages';

const BROKEN_ADDRESSES = [
    '/%E0%A4%A',
    '/en/%E0%A4%A',
    '/en/foo%zz.html',
    '/nl/%E0%A4%A',
    '/nl/profiel/%E0%A4%A',
];
const LANGUAGE_OF_PAGE = /<html[^>]*\slang="([a-z]+)"/u;
const LEAST_LINKS = 15;
const MENU_LINKS = '[data-slot="navigation-menu-content"][data-state="open"] a';
const OWN_LINKS = 'a[href^="/"]';
const SITEMAP_ADDRESS = /(?:<loc>|href=")([^"<]+)/gu;

const PAGES_WITH_LINKS = [
    routes.home,
    routes.contact,
    routes.legal.privacy,
    routes.auth.login,
    routes.propCalculator.index,
];

const TRANSLATED_ROUTES = [...PUBLIC_ROUTES, ...PRIVATE_ROUTES].filter(
    (route) => inOwnWords(route, Locale.Dutch) !== route,
);

const UNKNOWN_ADDRESSES = ['/unknown', '/nl/onbekend', '/legal/unknown'];
const UNKNOWN_PRIVATE_ADDRESSES = ['/profile/unknown', '/nl/profiel/onbekend'];

async function answerOf(
    request: APIRequestContext,
    address: string,
): Promise<string> {
    const answer = await request.get(address, { maxRedirects: 0 });
    return `${address}: ${String(answer.status())}`;
}

async function answersOf(
    request: APIRequestContext,
    addresses: readonly string[],
): Promise<string[]> {
    return Promise.all(addresses.map((address) => answerOf(request, address)));
}

async function expectPage(
    request: APIRequestContext,
    address: string,
    locale: Locale,
): Promise<void> {
    const answer = await request.get(address, { maxRedirects: 0 });
    expect(answer.status(), address).toBe(200);
    const [, language] = LANGUAGE_OF_PAGE.exec(await answer.text()) ?? [];
    expect(language, `language of ${address}`).toBe(locale);
}

async function ownLinksOf(page: Page): Promise<string[]> {
    return page
        .locator(OWN_LINKS)
        .evaluateAll((links) =>
            links.flatMap((link) =>
                link instanceof HTMLAnchorElement ? [link.pathname] : [],
            ),
        );
}

function wrongAddressesOf(route: string): string[] {
    const shared = route.split('/');
    const translated = inOwnWords(route, Locale.Dutch);
    const dutch = translated.split('/');
    const mixed = shared.flatMap((word, index) => {
        const dutchWord = dutch[index] ?? word;
        return dutchWord === word
            ? []
            : [
                  `/${Locale.Dutch}${dutch.with(index, word).join('/')}`,
                  shared.with(index, dutchWord).join('/'),
              ];
    });
    return [
        ...new Set([
            ...mixed,
            `/${Locale.Dutch}${route}`,
            `/${Locale.English}${translated}`,
            translated,
        ]),
    ];
}

for (const locale of LOCALES) {
    for (const route of PUBLIC_ROUTES) {
        const address = localizedPath(route, locale);
        test(`${address} answers in its own language`, async ({ request }) => {
            await expectPage(request, address, locale);
        });
    }

    for (const route of PRIVATE_ROUTES) {
        const address = localizedPath(route, locale);
        test(`${address} answers a person who is logged in`, async ({
            baseURL = '',
            page,
        }) => {
            test.skip(
                process.env.E2E_ROOT_EMAIL === undefined,
                'Requires a root account',
            );
            await signInAsRoot(page, baseURL);
            await expectPage(page.request, address, locale);
        });
    }

    test(`private pages lead a visitor to the login in ${locale}`, async ({
        baseURL,
        request,
    }) => {
        const answers = await Promise.all(
            PRIVATE_ROUTES.map(async (route) => {
                const address = localizedPath(route, locale);
                const answer = await request.get(address, { maxRedirects: 0 });
                const { pathname, searchParams } = new URL(
                    answer.headers().location ?? '',
                    baseURL,
                );
                return {
                    address,
                    login: pathname,
                    returnsTo: searchParams.get('callbackUrl'),
                    status: answer.status(),
                };
            }),
        );
        expect(answers).toEqual(
            PRIVATE_ROUTES.map((route) => ({
                address: localizedPath(route, locale),
                login: localizedPath(routes.auth.login, locale),
                returnsTo: route,
                status: 307,
            })),
        );
    });

    test(`every link of the site leads to a page in ${locale}`, async ({
        page,
    }) => {
        test.setTimeout(90_000);
        const links = new Set<string>();
        for (const route of PAGES_WITH_LINKS) {
            await openPage(page, localizedPath(route, locale));
            for (const link of await ownLinksOf(page)) links.add(link);
        }
        await openPage(page, localizedPath(routes.contact, locale));
        const menus = page.locator('[data-slot="navigation-menu-trigger"]');
        await expect(menus).toHaveCount(4);
        for (const menu of await menus.all()) {
            await menu.hover();
            await expect(menu).toHaveAttribute('aria-expanded', 'true');
            await expect(page.locator(MENU_LINKS).first()).toBeVisible();
            for (const link of await ownLinksOf(page)) links.add(link);
        }
        const addresses = [...links];
        expect(addresses.length).toBeGreaterThan(LEAST_LINKS);
        expect(await answersOf(page.request, addresses)).toEqual(
            addresses.map((address) => {
                const { pathname } = splitLocale(address);
                return `${address}: ${isPrivatePath(pathname) ? '307' : '200'}`;
            }),
        );
    });
}

for (const route of TRANSLATED_ROUTES) {
    test(`${route} does not exist in words of another language`, async ({
        request,
    }) => {
        const addresses = wrongAddressesOf(route);
        expect(await answersOf(request, addresses)).toEqual(
            addresses.map((address) => `${address}: 404`),
        );
    });
}

test('an address that nobody made answers 404', async ({ request }) => {
    expect(await answersOf(request, UNKNOWN_ADDRESSES)).toEqual(
        UNKNOWN_ADDRESSES.map((address) => `${address}: 404`),
    );
});

test('an address with a broken percent code answers 404', async ({
    request,
}) => {
    expect(await answersOf(request, BROKEN_ADDRESSES)).toEqual(
        BROKEN_ADDRESSES.map((address) => `${address}: 404`),
    );
});

test('an address that nobody made in the dashboard answers 404', async ({
    baseURL = '',
    page,
}) => {
    test.skip(
        process.env.E2E_ROOT_EMAIL === undefined,
        'Requires a root account',
    );
    await signInAsRoot(page, baseURL);
    expect(await answersOf(page.request, UNKNOWN_PRIVATE_ADDRESSES)).toEqual(
        UNKNOWN_PRIVATE_ADDRESSES.map((address) => `${address}: 404`),
    );
});

test('a wrong word keeps its address and its language', async ({ page }) => {
    const address = `/${Locale.Dutch}${routes.legal.terms}`;
    await page.goto(address);
    await expect(page).toHaveURL(address);
    await expect(page).toHaveTitle(/^Pagina niet gevonden/u);
    await expect(page.locator('html')).toHaveAttribute('lang', Locale.Dutch);
});

test('every address of the sitemap answers', async ({
    playwright,
    request,
}) => {
    const sitemap = await request.get('/sitemap.xml');
    const named = (await sitemap.text())
        .matchAll(SITEMAP_ADDRESS)
        .map(([, address = '']) => new URL(address).pathname)
        .toArray();
    const addresses = [...new Set(named)];
    expect(addresses.length).toBeGreaterThan(PUBLIC_ROUTES.length);
    const answers = await Promise.all(
        addresses.map(async (address) => {
            const visitor = await playwright.request.newContext({
                baseURL: sitemap.url(),
            });
            try {
                return await answerOf(visitor, address);
            } finally {
                await visitor.dispose();
            }
        }),
    );
    expect(answers).toEqual(addresses.map((address) => `${address}: 200`));
});
