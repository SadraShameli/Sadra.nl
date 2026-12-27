import { expect, type Locator, type Page } from '@playwright/test';

import { routes } from '~/lib/site/routes';

import { PRIVATE, rootTest } from './support/rootSession';
import { openPage } from './support/sitePages';

const TYPED = 'Left behind';

const NEW_FORMS = [
    { address: routes.propCalculator.accounts.new, field: 'label' },
    { address: routes.lifting.programNew, field: 'name' },
    { address: routes.resume.cvNew, field: 'title' },
] as const;

function fieldOf(page: Page, name: string): Locator {
    return page.locator(`input[name="${name}"]`).filter({ visible: true });
}

async function leaveForOverview(page: Page): Promise<void> {
    await page
        .locator('[data-slot="sidebar"]')
        .locator(`a[href="${routes.profile.index}"]`)
        .click();
    await page
        .getByRole('alertdialog')
        .getByRole('button', { exact: true, name: 'Discard' })
        .click();
    await expect(page).toHaveURL(routes.profile.index);
}

for (const { address, field } of NEW_FORMS)
    rootTest(
        `${address} is empty after its text was discarded`,
        PRIVATE,
        async ({ page }) => {
            await openPage(page, address);
            const start = await fieldOf(page, field).inputValue();
            await fieldOf(page, field).fill(TYPED);
            await leaveForOverview(page);
            await page.goBack();
            await expect(page).toHaveURL(address);
            await expect(fieldOf(page, field)).toHaveValue(start);
        },
    );

rootTest(
    'the account page forgets typed passwords once it is left',
    PRIVATE,
    async ({ page }) => {
        await openPage(page, routes.profile.account);
        await fieldOf(page, 'current').fill(TYPED);
        await fieldOf(page, 'password').fill(TYPED);
        await leaveForOverview(page);
        await page.goBack();
        await expect(page).toHaveURL(routes.profile.account);
        await expect(fieldOf(page, 'current')).toHaveValue('');
        await expect(fieldOf(page, 'password')).toHaveValue('');
    },
);
