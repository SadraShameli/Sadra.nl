import { instant } from '@next/playwright';
import { expect, test } from '@playwright/test';

test('the login page is whole in its frame on a direct visit', async ({
    baseURL,
    page,
}) => {
    if (baseURL === undefined) throw new TypeError('baseURL is not set');
    await instant(
        page,
        async () => {
            await page.goto('/login');
            await expect(
                page.getByRole('textbox', { name: 'Email' }),
            ).toBeVisible();
            await expect(
                page.locator('[data-slot="pending-page"]'),
            ).toHaveCount(0);
        },
        { baseURL },
    );
});
