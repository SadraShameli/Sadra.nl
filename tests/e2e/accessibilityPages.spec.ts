import { expect, type Page, test } from '@playwright/test';

import { EmailLink } from '~/lib/auth/EmailLink';
import { DEFAULT_LOCALE } from '~/lib/i18n/Locale';
import { routes, withQuery } from '~/lib/site/routes';
import { ColorMode } from '~/lib/theme';

import { expectAccessible, walkWithTab } from './accessibility';
import { signInAsRoot } from './support/rootSession';
import {
    COMPUTER_WIDTH,
    OpenedPart,
    OPENINGS,
    openPage,
    openPart,
    openRoute,
    PHONE_WIDTH,
    PRIVATE_ROUTES,
    PUBLIC_ROUTES,
    settle,
} from './support/sitePages';

const HEIGHT = 900;
const NAMED_PARTS: readonly OpenedPart[] = [OpenedPart.Menu, OpenedPart.Window];
const THEMES = [ColorMode.Dark, ColorMode.Light];
const WIDTHS = [PHONE_WIDTH, COMPUTER_WIDTH];

const WALKED_WIDTH: Readonly<Record<ColorMode, number>> = {
    [ColorMode.Dark]: COMPUTER_WIDTH,
    [ColorMode.Light]: PHONE_WIDTH,
};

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

test.describe.configure({ timeout: 90_000 });

async function chooseTheme(page: Page, theme: ColorMode): Promise<void> {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(
        (mode) => localStorage.setItem('theme', mode),
        theme,
    );
}

async function expectAccessiblePage(
    page: Page,
    theme: ColorMode,
): Promise<void> {
    await expect(page.locator('html')).toContainClass(theme);
    for (const width of WIDTHS) {
        await page.setViewportSize({ height: HEIGHT, width });
        await settle(page);
        await expectAccessible(page);
    }
    await page.setViewportSize({ height: HEIGHT, width: WALKED_WIDTH[theme] });
    await settle(page);
    await walkWithTab(page);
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

for (const theme of THEMES) {
    for (const route of PUBLIC_ROUTES) {
        test(`${route} is accessible in ${theme}`, async ({ page }) => {
            await chooseTheme(page, theme);
            await openRoute(page, route, DEFAULT_LOCALE);
            await expectAccessiblePage(page, theme);
        });
    }

    for (const address of OTHER_PUBLIC_SCREENS) {
        test(`the screen of ${address} is accessible in ${theme}`, async ({
            page,
        }) => {
            await chooseTheme(page, theme);
            await openPage(page, address);
            await expectAccessiblePage(page, theme);
        });
    }

    test.describe(`private pages in ${theme}`, () => {
        test.skip(
            process.env.E2E_ROOT_EMAIL === undefined,
            'Requires a root account',
        );

        test.beforeEach(async ({ baseURL = '', page }) => {
            await chooseTheme(page, theme);
            await signInAsRoot(page, baseURL);
        });

        for (const route of PRIVATE_ROUTES) {
            test(`${route} is accessible`, async ({ page }) => {
                await openRoute(page, route, DEFAULT_LOCALE);
                await expectAccessiblePage(page, theme);
            });
        }

        test('a missing page of the dashboard is accessible', async ({
            page,
        }) => {
            await openPage(page, `${routes.profile.index}/unknown`);
            await expectAccessiblePage(page, theme);
        });

        for (const record of RECORDS) {
            test(`the page of one ${record.name} is accessible`, async ({
                page,
            }) => {
                const address = await firstRecordOf(page, record);
                test.skip(
                    address === null,
                    `The test database holds no ${record.name}`,
                );
                if (address === null) return;
                await openRoute(page, address, DEFAULT_LOCALE);
                await expectAccessiblePage(page, theme);
            });
        }
    });

    for (const opening of OPENINGS) {
        test(`${opening.name} is accessible in ${theme}`, async ({
            baseURL = '',
            page,
        }) => {
            test.skip(
                opening.isPrivate === true &&
                    process.env.E2E_ROOT_EMAIL === undefined,
                'Requires a root account',
            );
            await chooseTheme(page, theme);
            if (opening.isPrivate === true) await signInAsRoot(page, baseURL);
            for (const width of opening.widths) {
                await page.setViewportSize({ height: HEIGHT, width });
                await openRoute(page, opening.address, DEFAULT_LOCALE);
                await expect(page.locator('html')).toContainClass(theme);
                const part = await openPart(page, opening);
                await expectAccessible(page, { within: opening.part });
                if (NAMED_PARTS.includes(opening.part))
                    await expect(part).toHaveAccessibleName(/\S/u);
                if (opening.keepsFocus === true) await walkWithTab(page);
            }
        });
    }
}

test('the phone menu can be reached with the keyboard', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ height: HEIGHT, width: PHONE_WIDTH });
    await openRoute(page, routes.contact, DEFAULT_LOCALE);
    const menu = page.locator(OpenedPart.Window);
    await page.getByRole('button', { name: 'Open menu' }).focus();
    await page.keyboard.press('Enter');
    await expect(menu).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(menu.locator(':focus')).toHaveCount(1);
});
