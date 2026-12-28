import { instant } from '@next/playwright';
import { expect, test } from '@playwright/test';

test('the home page is whole in its frame on a direct visit', async ({
    baseURL,
    page,
}) => {
    if (baseURL === undefined) throw new TypeError('baseURL is not set');
    await instant(
        page,
        async () => {
            await page.goto('/');
            await expect(
                page.getByRole('heading', { level: 1 }),
            ).toBeVisible();
            await expect(
                page.locator('[data-slot="pending-page"]'),
            ).toHaveCount(0);
        },
        { baseURL },
    );
});
