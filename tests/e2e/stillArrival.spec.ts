import { expect, test } from '@playwright/test';

import { routes } from '~/lib/site/routes';

import { layoutShift } from './support/layoutShift';
import { COMPUTER_WIDTH, PHONE_WIDTH } from './support/sitePages';

const HEIGHT = 900;
const MOST_MOVEMENT = 0.1;
const ROUTES = [routes.contact, routes.auth.login, routes.propCalculator.index];

for (const route of ROUTES)
    for (const width of [PHONE_WIDTH, COMPUTER_WIDTH])
        test(`${route} stays in place while it arrives at ${String(width)}`, async ({
            page,
        }) => {
            await page.setViewportSize({ height: HEIGHT, width });
            await page.goto(route, { waitUntil: 'networkidle' });
            await page.evaluate(() => document.fonts.ready.then(() => null));
            expect(await layoutShift(page)).toBeLessThan(MOST_MOVEMENT);
        });
