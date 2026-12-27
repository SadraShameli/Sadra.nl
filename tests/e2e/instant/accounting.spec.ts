import { instant } from '@next/playwright';
import { expect } from '@playwright/test';
import { PRIVATE, rootTest } from '~tests/e2e/support/rootSession';

rootTest(
    'accounting dashboard shell commits under instant()',
    PRIVATE,
    async ({ baseURL, page }) => {
        if (baseURL === undefined) throw new TypeError('baseURL is not set');
        const mainContent = page.locator('#main-content');
        const start = mainContent.getByRole('button', {
            exact: true,
            name: 'Read transactions',
        });

        await instant(
            page,
            async () => {
                await page.goto('/profile/accounting');
                await expect(
                    page.getByRole('heading', {
                        exact: true,
                        level: 1,
                        name: 'New import',
                    }),
                ).toBeVisible();
                await expect(
                    mainContent
                        .locator('[data-slot="route-subnav"]')
                        .getByRole('link', { exact: true, name: 'Imports' }),
                ).toBeVisible();
                await expect(start).toBeDisabled();
            },
            { baseURL },
        );

        await page.reload();
        await expect(start).toBeVisible();
        await expect(
            mainContent.getByRole('cell', { name: '1', exact: true }),
        ).toBeVisible();
    },
);
