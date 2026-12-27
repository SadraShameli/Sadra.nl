import { expect } from '@playwright/test';

import { PRIVATE, rootTest } from './support/rootSession';

const PAGES = [
    '/profile',
    '/profile/account',
    '/profile/lifting/history',
    '/profile/lifting/settings',
    '/profile/sensor-hub',
];

const DESKTOP_SIZES = [
    { height: 900, width: 1440 },
    { height: 600, width: 1024 },
];

function pixelsBelowScreen(): number {
    return document.documentElement.scrollHeight - innerHeight;
}

for (const path of PAGES)
    rootTest(
        `only the panel of ${path} scrolls on a desktop, never the page`,
        PRIVATE,
        async ({ page }) => {
            await page.goto(path);
            for (const size of DESKTOP_SIZES) {
                await page.setViewportSize(size);
                await expect(
                    page.getByRole('heading', { level: 1 }),
                ).toBeVisible();
                await expect(
                    page.locator('main [aria-busy="true"]'),
                ).toHaveCount(0);
                await expect
                    .poll(() => page.evaluate(pixelsBelowScreen), {
                        message: `${path} at ${String(size.width)}`,
                    })
                    .toBe(0);
            }
        },
    );
