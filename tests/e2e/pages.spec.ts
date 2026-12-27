import { type Page, test } from '@playwright/test';

import { EmailLink } from '~/lib/auth/EmailLink';
import { DEFAULT_LOCALE, Locale, LOCALES } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { routes, withQuery } from '~/lib/site/routes';

import { expectAccessiblePage } from './support/pageAccess';
import { expectFit, expectRoomForLetters } from './support/pageWidth';
import { PRIVATE, rootTest } from './support/rootSession';
import {
    openPage,
    openRoute,
    PRIVATE_ROUTES,
    PUBLIC_ROUTES,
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

const OTHER_PUBLIC_SCREENS = [
    '/unknown',
    withQuery(routes.auth.error, {
        error: 'TOKEN_EXPIRED',
        link: EmailLink.PasswordReset,
    }),
    withQuery(routes.auth.forgotPassword, { sent: 1 }),
    withQuery(routes.auth.resetPassword, { token: 'unused' }),
    withQuery(routes.auth.verifyRequest, { link: EmailLink.Verification }),
];

const RECORDS = [
    {
        list: routes.accounting.runs,
        name: 'import',
        parent: routes.accounting.run(''),
    },
    {
        list: routes.lifting.exercises,
        name: 'exercise',
        parent: routes.lifting.exercise(''),
    },
    {
        list: routes.lifting.history,
        name: 'workout',
        parent: routes.lifting.workout(''),
    },
    {
        list: routes.lifting.programs,
        name: 'program',
        parent: routes.lifting.program(''),
    },
    {
        list: routes.propCalculator.accounts.index,
        name: 'prop account',
        parent: routes.propCalculator.accounts.detail(''),
    },
];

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

async function firstRecordOf(
    page: Page,
    { list, parent }: (typeof RECORDS)[number],
): Promise<null | string> {
    await openRoute(page, list, DEFAULT_LOCALE);
    const addresses = await page
        .locator(`a[href^="${parent}"]`)
        .evaluateAll((links) =>
            links.map((link) => link.getAttribute('href') ?? ''),
        );
    return (
        addresses.find(
            (address) =>
                !PRIVATE_ROUTES.includes(address) &&
                /^[^/?#]+$/u.test(address.slice(parent.length)),
        ) ?? null
    );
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
        await expectAccessibleScreen(page, `${routes.profile.index}/unknown`);
    },
);

for (const record of RECORDS)
    rootTest(
        `the page of one ${record.name} is accessible`,
        PRIVATE,
        async ({ page }) => {
            const address = await firstRecordOf(page, record);
            rootTest.skip(
                address === null,
                `The test database holds no ${record.name}`,
            );
            if (address === null) return;
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await openRoute(page, address, DEFAULT_LOCALE);
            await expectAccessiblePage(page);
        },
    );
