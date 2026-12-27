import { expect, type Page, test } from '@playwright/test';

import { Locale } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { routes } from '~/lib/site/routes';

import { signInAsRoot } from './support/rootSession';

const WIDTHS = [640, 768, 900, 1024, 1152, 1280];
const LETTER_SIZES = ['100%', '200%'];
const PAGES = [
    routes.home,
    routes.contact,
    routes.legal.privacy,
    routes.auth.login,
    routes.auth.signup,
];

const PRIVATE_PAGES = [
    routes.profile.index,
    routes.profile.account,
    routes.lifting.exercises,
    routes.accounting.transactions,
    routes.propCalculator.index,
    routes.propCalculator.simulator,
    routes.propCalculator.accounts.new,
];

function overlappingTexts(): string[] {
    const leastPixels = 5;
    const isPinned = (element: Element) => {
        for (
            let box: Element | null = element;
            box !== null;
            box = box.parentElement
        )
            if (['fixed', 'sticky'].includes(getComputedStyle(box).position))
                return true;
        return false;
    };
    const texts = [...document.querySelectorAll('body *')]
        .filter(
            (element) =>
                element.checkVisibility({
                    opacityProperty: true,
                    visibilityProperty: true,
                }) &&
                element.closest('[aria-hidden="true"], .sr-only, svg') ===
                    null &&
                [...element.childNodes].some(
                    (node) =>
                        node.nodeType === Node.TEXT_NODE &&
                        node.textContent?.trim() !== '',
                ),
        )
        .map((element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            let { bottom, left, right, top } = range.getBoundingClientRect();
            for (
                let box: Element | null = element;
                box !== null && box !== document.body;
                box = box.parentElement
            ) {
                if (getComputedStyle(box).overflow === 'visible') continue;
                const edge = box.getBoundingClientRect();
                bottom = Math.min(bottom, edge.bottom);
                left = Math.max(left, edge.left);
                right = Math.min(right, edge.right);
                top = Math.max(top, edge.top);
            }
            return { bottom, element, left, right, top };
        });
    return texts.flatMap((one, index) =>
        texts
            .slice(index + 1)
            .filter(
                (other) =>
                    !one.element.contains(other.element) &&
                    !other.element.contains(one.element) &&
                    isPinned(one.element) === isPinned(other.element) &&
                    Math.min(one.right, other.right) -
                        Math.max(one.left, other.left) >
                        leastPixels &&
                    Math.min(one.bottom, other.bottom) -
                        Math.max(one.top, other.top) >
                        leastPixels,
            )
            .map(
                (other) =>
                    `${one.element.textContent} over ${other.element.textContent}`,
            ),
    );
}

async function expectFit(tab: Page, address: string): Promise<void> {
    await tab.emulateMedia({ reducedMotion: 'reduce' });
    await tab.goto(address);
    for (const letters of LETTER_SIZES) {
        await tab.evaluate((size) => {
            document.documentElement.style.fontSize = size;
        }, letters);
        for (const width of WIDTHS) {
            const place = `${address}, ${letters} at ${String(width)}`;
            await tab.setViewportSize({ height: 800, width });
            const sideways = await tab.evaluate(
                () =>
                    document.documentElement.scrollWidth -
                    document.documentElement.clientWidth,
            );
            expect(sideways, place).toBe(0);
            expect(await tab.evaluate(overlappingTexts), place).toEqual([]);
        }
    }
}

for (const page of PAGES) {
    const address = localizedPath(page, Locale.Dutch);
    test(`${address} fits every width, also with double letters`, async ({
        page: tab,
    }) => {
        await expectFit(tab, address);
    });
}

for (const page of PRIVATE_PAGES) {
    const address = localizedPath(page, Locale.Dutch);
    test(`${address} fits every width, also with double letters`, async ({
        baseURL,
        page: tab,
    }) => {
        test.skip(
            process.env.E2E_ROOT_EMAIL === undefined,
            'Requires a root account',
        );
        if (baseURL === undefined) throw new TypeError('Expected a base URL');
        await signInAsRoot(tab, baseURL);
        await expectFit(tab, address);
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
