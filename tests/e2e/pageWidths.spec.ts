import { expect, test } from '@playwright/test';

import { Locale } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { routes } from '~/lib/site/routes';

const WIDTHS = [640, 768, 900, 1024, 1152, 1280];
const LETTER_SIZES = ['100%', '200%'];
const PAGES = [
    routes.home,
    routes.contact,
    routes.legal.privacy,
    routes.auth.login,
    routes.auth.signup,
];

for (const page of PAGES) {
    const address = localizedPath(page, Locale.Dutch);
    test(`${address} fits every width, also with double letters`, async ({
        page: tab,
    }) => {
        await tab.goto(address);
        for (const letters of LETTER_SIZES) {
            await tab.evaluate((size) => {
                document.documentElement.style.fontSize = size;
            }, letters);
            for (const width of WIDTHS) {
                await tab.setViewportSize({ height: 800, width });
                const sideways = await tab.evaluate(
                    () =>
                        document.documentElement.scrollWidth -
                        document.documentElement.clientWidth,
                );
                expect(sideways, `${letters} at ${String(width)}`).toBe(0);
            }
        }
    });
}

test('the page keeps its width while the language menu of the footer is open', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(localizedPath(routes.contact, Locale.Dutch));
    const width = () =>
        page.evaluate(() => document.documentElement.clientWidth);
    const closed = await width();
    await page.getByRole('contentinfo').getByRole('button').last().click();
    await expect(page.getByRole('menuitemradio')).toHaveCount(2);
    expect(await width()).toBe(closed);
});
