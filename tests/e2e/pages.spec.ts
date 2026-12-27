import { type Page, test } from '@playwright/test';

import { DEFAULT_LOCALE, Locale, LOCALES } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { routes } from '~/lib/site/routes';

import { expectAccessiblePage } from './support/pageAccess';
import { expectFit, expectRoomForLetters } from './support/pageWidth';
import { PRIVATE, rootTest } from './support/rootSession';
import {
    MISSING_PRIVATE_PAGE,
    openPage,
    openRecord,
    openRoute,
    OTHER_PUBLIC_SCREENS,
    PRIVATE_ROUTES,
    PUBLIC_ROUTES,
    RECORDS,
} from './support/sitePages';

const LETTER_ROUTES: ReadonlySet<string> = new Set([
    routes.accounting.transactions,
    routes.auth.login,
    routes.auth.signup,
    routes.contact,
    routes.home,
    routes.legal.privacy,
    routes.lifting.exercises,
    routes.profile.account,
    routes.profile.index,
    routes.propCalculator.accounts.new,
    routes.propCalculator.index,
    routes.propCalculator.simulator,
]);

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

async function expectAccessibleScreen(
    page: Page,
    address: string,
): Promise<void> {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPage(page, address);
    await expectAccessiblePage(page);
}

async function expectSoundPage(
    page: Page,
    route: string,
    locale: Locale,
): Promise<void> {
    const address = localizedPath(route, locale);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openRoute(page, route, locale);
    await expectFit(page, address);
    if (locale === DEFAULT_LOCALE) await expectAccessiblePage(page);
    if (locale === Locale.Dutch && LETTER_ROUTES.has(route))
        await expectRoomForLetters(page, address);
}

for (const locale of LOCALES) {
    const checks =
        locale === DEFAULT_LOCALE ? 'fits and is accessible' : 'fits';

    for (const route of PUBLIC_ROUTES)
        test(`${localizedPath(route, locale)} ${checks}`, async ({ page }) => {
            await expectSoundPage(page, route, locale);
        });

    for (const route of PRIVATE_ROUTES)
        rootTest(
            `${localizedPath(route, locale)} ${checks}`,
            PRIVATE,
            async ({ page }) => {
                await expectSoundPage(page, route, locale);
            },
        );
}

for (const address of OTHER_PUBLIC_SCREENS)
    test(`the screen of ${address} is accessible`, async ({ page }) => {
        await expectAccessibleScreen(page, address);
    });

rootTest(
    'a missing page of the dashboard is accessible',
    PRIVATE,
    async ({ page }) => {
        await expectAccessibleScreen(page, MISSING_PRIVATE_PAGE);
    },
);

for (const record of RECORDS)
    rootTest(
        `the page of one ${record.name} is accessible`,
        PRIVATE,
        async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            rootTest.skip(
                !(await openRecord(page, record)),
                `The test database holds no ${record.name}`,
            );
            await expectAccessiblePage(page);
        },
    );
