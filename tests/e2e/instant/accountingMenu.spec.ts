import { instant } from '@next/playwright';
import { expect } from '@playwright/test';
import { PRIVATE, rootTest } from '~tests/e2e/support/rootSession';

rootTest(
    'the menu opens the import page at once from the overview',
    PRIVATE,
    async ({ page }) => {
        await page.goto('/profile');
        const menu = page.getByRole('navigation', { name: 'Profile' });
        const title = page.getByRole('heading', {
            exact: true,
            level: 1,
            name: 'New import',
        });

        await instant(page, async () => {
            await menu
                .getByRole('link', { exact: true, name: 'Accounting' })
                .click();
            await expect(title).toBeVisible();
            await expect(menu).toBeVisible();
        });

        await expect(
            page.locator('#main-content').getByRole('button', {
                exact: true,
                name: 'Read transactions',
            }),
        ).toBeVisible();
    },
);
