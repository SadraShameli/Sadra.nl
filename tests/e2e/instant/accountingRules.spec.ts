import { instant } from '@next/playwright';
import { expect } from '@playwright/test';
import { PRIVATE, rootTest } from '~tests/e2e/support/rootSession';

rootTest(
    'the booking rules stand in their frame at once on a direct visit',
    PRIVATE,
    async ({ baseURL, page }) => {
        if (baseURL === undefined) throw new TypeError('baseURL is not set');
        const mainContent = page.locator('#main-content');
        const title = page.getByRole('heading', {
            exact: true,
            level: 1,
            name: 'Booking rules',
        });
        const pending = mainContent.locator('[data-slot="pending-page"]');

        await instant(
            page,
            async () => {
                await page.goto('/profile/accounting/rules');
                await expect(title).toBeVisible();
                await expect(pending).toBeVisible();
            },
            { baseURL },
        );

        await page.reload();
        await expect(title).toBeVisible();
        await expect(pending).toHaveCount(0);
        await expect(
            mainContent.locator('a[href="/profile/accounting/connections"]'),
        ).toBeVisible();
    },
);
