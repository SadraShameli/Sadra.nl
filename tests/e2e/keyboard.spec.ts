import { expect, type Page, test } from '@playwright/test';

import { DEFAULT_LOCALE } from '~/lib/i18n/Locale';
import { routes } from '~/lib/site/routes';
import { ColorMode } from '~/lib/theme';

import { walkWithTab } from './accessibility';
import { showTheme, THEMES } from './support/pageAccess';
import { PRIVATE, rootTest } from './support/rootSession';
import {
    COMPUTER_WIDTH,
    MISSING_PRIVATE_PAGE,
    type Opening,
    OPENINGS,
    openPage,
    openPart,
    openRecord,
    openRoute,
    OTHER_PUBLIC_SCREENS,
    PHONE_WIDTH,
    PRIVATE_ROUTES,
    PUBLIC_ROUTES,
    RECORDS,
    settle,
} from './support/sitePages';

const HEIGHT = 900;
const LOW_SCREEN = 600;
const PAGE_WALKS = [
    [ColorMode.Light, PHONE_WIDTH],
    [ColorMode.Dark, COMPUTER_WIDTH],
] as const;
const WALKED_OPENINGS = OPENINGS.filter(({ keepsFocus = false }) => keepsFocus);

test.use({
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
    trace: 'off',
});

async function walk(page: Page, place: string): Promise<void> {
    await expect.soft(walkWithTab(page), place).resolves.toBeUndefined();
}

async function walkOpening(page: Page, opening: Opening): Promise<void> {
    const [firstWidth = COMPUTER_WIDTH] = opening.widths;
    await page.setViewportSize({ height: LOW_SCREEN, width: firstWidth });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openRoute(page, opening.address, DEFAULT_LOCALE);
    for (const width of opening.widths) {
        await page.setViewportSize({ height: LOW_SCREEN, width });
        const part = await openPart(page, opening);
        for (const theme of THEMES) {
            await showTheme(page, theme);
            await walk(page, `${theme} at ${String(width)}`);
        }
        await page.keyboard.press('Escape');
        await expect(part).toHaveCount(0);
    }
}

async function walkPage(page: Page): Promise<void> {
    for (const [theme, width] of PAGE_WALKS) {
        await showTheme(page, theme);
        await page.setViewportSize({ height: HEIGHT, width });
        await settle(page);
        await walk(page, `${theme} at ${String(width)}`);
    }
}

for (const route of PUBLIC_ROUTES)
    test(`Tab reaches every part of ${route}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openRoute(page, route, DEFAULT_LOCALE);
        await walkPage(page);
    });

for (const address of OTHER_PUBLIC_SCREENS)
    test(`Tab reaches every part of the screen of ${address}`, async ({
        page,
    }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openPage(page, address);
        await walkPage(page);
    });

for (const route of PRIVATE_ROUTES)
    rootTest(
        `Tab reaches every part of ${route}`,
        PRIVATE,
        async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await openRoute(page, route, DEFAULT_LOCALE);
            await walkPage(page);
        },
    );

rootTest(
    'Tab reaches every part of a missing page of the dashboard',
    PRIVATE,
    async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openPage(page, MISSING_PRIVATE_PAGE);
        await walkPage(page);
    },
);

for (const record of RECORDS)
    rootTest(
        `Tab reaches every part of the page of one ${record.name}`,
        PRIVATE,
        async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            rootTest.skip(
                !(await openRecord(page, record)),
                `The test database holds no ${record.name}`,
            );
            await walkPage(page);
        },
    );

for (const opening of WALKED_OPENINGS) {
    const title = `Tab reaches every part of ${opening.name}`;
    if (opening.isPrivate === true)
        rootTest(title, PRIVATE, async ({ page }) => {
            await walkOpening(page, opening);
        });
    else
        test(title, async ({ page }) => {
            await walkOpening(page, opening);
        });
}

test('the phone menu takes the keyboard in and gives it back', async ({
    page,
}) => {
    await page.setViewportSize({ height: LOW_SCREEN, width: PHONE_WIDTH });
    await openRoute(page, routes.contact, DEFAULT_LOCALE);
    const menu = page.getByRole('dialog', { exact: true, name: 'Main' });
    await page.getByRole('button', { name: 'Open menu' }).focus();
    await page.keyboard.press('Enter');
    await expect(menu.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(menu.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(
        page.getByRole('button', { name: 'Open menu' }),
    ).toBeFocused();
});
