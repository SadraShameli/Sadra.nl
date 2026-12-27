import { expect, type Page, test } from '@playwright/test';

import { ColorMode } from '~/lib/theme';

import { expectAccessible, walkWithTab } from '../accessibility';
import { COMPUTER_WIDTH, PHONE_WIDTH, settle } from './sitePages';

const HEIGHT = 900;
const WALKS = [
    [ColorMode.Light, PHONE_WIDTH],
    [ColorMode.Dark, COMPUTER_WIDTH],
] as const;
const WIDTHS = [PHONE_WIDTH, COMPUTER_WIDTH];

export const THEMES = [ColorMode.Dark, ColorMode.Light];

export async function expectAccessiblePage(page: Page): Promise<void> {
    for (const theme of THEMES) {
        await showTheme(page, theme);
        for (const width of WIDTHS) {
            await test.step(`${theme} at ${String(width)}`, async () => {
                await page.setViewportSize({ height: HEIGHT, width });
                await settle(page);
                await expectAccessible(page);
            });
        }
    }
    for (const [theme, width] of WALKS) {
        await test.step(`Tab in ${theme} at ${String(width)}`, async () => {
            await showTheme(page, theme);
            await page.setViewportSize({ height: HEIGHT, width });
            await settle(page);
            await walkWithTab(page);
        });
    }
}

export async function showTheme(page: Page, theme: ColorMode): Promise<void> {
    await page.evaluate((newValue) => {
        const key = 'theme';
        localStorage.setItem(key, newValue);
        window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
    }, theme);
    await expect(page.locator('html')).toContainClass(theme);
}
