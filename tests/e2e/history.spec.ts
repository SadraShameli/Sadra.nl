import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { routes } from '~/lib/site/routes';
import { ColorMode } from '~/lib/theme';

import { PRIVATE, rootTest } from './support/rootSession';
import {
    COMPUTER_WIDTH,
    OpenedPart,
    type Opening,
    OPENINGS,
    openPage,
    openPart,
    settle,
} from './support/sitePages';

const CAME_FROM: ReadonlyMap<string, string> = new Map([
    [routes.contact, routes.legal.privacy],
    [routes.profile.account, routes.profile.index],
    [routes.propCalculator.index, routes.propCalculator.sizing],
]);
const EARLY_OPENINGS = OPENINGS.filter(
    ({ address, isPrivate = false }) =>
        address === routes.contact && !isPrivate,
);
const HEIGHT = 900;
const PRESSED_OPENINGS = OPENINGS.filter(({ isHovered = false }) => !isHovered);

type Look = Readonly<Record<string, boolean | null | string>>;

interface Stop {
    readonly address: string;
    readonly arrive: (page: Page) => Promise<void>;
    readonly leftBehind?: string;
}

interface Walk {
    readonly start: string;
    readonly stops: readonly Stop[];
}

const PUBLIC_WALK: Walk = {
    start: routes.contact,
    stops: [
        {
            address: routes.propCalculator.index,
            arrive: async (page) => {
                const menu = page.getByRole('navigation', {
                    exact: true,
                    name: 'Main',
                });
                await menu
                    .getByRole('button', { exact: true, name: 'Tools' })
                    .hover();
                await menu
                    .getByRole('link', { exact: true, name: 'All tools' })
                    .click();
            },
        },
        {
            address: routes.auth.login,
            arrive: (page) =>
                page
                    .locator('[data-slot="sidebar-footer"]')
                    .getByRole('link', { exact: true, name: 'Log in' })
                    .click(),
            leftBehind: '.app-dashboard',
        },
        {
            address: routes.home,
            arrive: (page) =>
                page
                    .getByRole('navigation', { exact: true, name: 'Main' })
                    .getByRole('link', { exact: true, name: 'Home' })
                    .click(),
            leftBehind: '.app-auth',
        },
        {
            address: routes.contact,
            arrive: (page) =>
                page
                    .getByRole('contentinfo')
                    .getByRole('link', { exact: true, name: 'Get in touch' })
                    .click(),
        },
    ],
};

const PRIVATE_WALK: Walk = {
    start: routes.propCalculator.accounts.new,
    stops: [
        {
            address: routes.profile.index,
            arrive: (page) =>
                page
                    .locator('[data-slot="sidebar"]')
                    .locator(`a[href="${routes.profile.index}"]`)
                    .click(),
            leftBehind: '[data-slot="save-bar"]',
        },
        {
            address: routes.home,
            arrive: (page) =>
                page
                    .getByRole('banner')
                    .getByRole('link', { name: 'View site' })
                    .click(),
            leftBehind: '.app-dashboard',
        },
    ],
};

test.use({ viewport: { height: HEIGHT, width: 1440 } });

async function comeByLink(page: Page, address: string): Promise<string> {
    const start = CAME_FROM.get(address) ?? routes.propCalculator.index;
    await openPage(page, start);
    const link = `a[href="${address}"]`;
    const isInMenu = address === routes.profile.account;
    if (isInMenu)
        await page.getByRole('button', { name: /^Account menu for /u }).click();
    await page
        .locator(isInMenu ? `${OpenedPart.Menu} ${link}` : link)
        .filter({ visible: true })
        .first()
        .click();
    await expectPathname(page, address);
    await settle(page);
    return start;
}

async function expectClosedAfterBack(
    page: Page,
    opening: Opening,
): Promise<void> {
    const start = await comeByLink(page, opening.address);
    const [width = COMPUTER_WIDTH] = opening.widths;
    await page.setViewportSize({ height: HEIGHT, width });
    const title = page.locator('h1').filter({ visible: true });
    const text = (await title.textContent()) ?? '';
    const part = page.locator(opening.part).filter({ visible: true });
    await openPart(page, opening);
    await page.goBack();
    await expectPathname(page, start);
    await expect(title).not.toHaveText(text);
    await expect(part, 'after Back').toHaveCount(0);
    await page.goForward();
    await expectPathname(page, opening.address);
    await expect(title).toHaveText(text);
    await expect(part, 'after Forward').toHaveCount(0);
}

async function expectFreshLook(
    page: Page,
    address: string,
    looks: ReadonlyMap<string, Look>,
): Promise<void> {
    await expect(page).toHaveURL(address);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect
        .poll(() => page.evaluate(lookOfPage), { message: address })
        .toEqual(looks.get(address));
}

async function expectPathname(page: Page, address: string): Promise<void> {
    await expect.poll(() => new URL(page.url()).pathname).toBe(address);
}

async function freshLooks(
    context: BrowserContext,
    { start, stops }: Walk,
): Promise<ReadonlyMap<string, Look>> {
    const looks = new Map<string, Look>();
    const page = await context.newPage();
    for (const address of [start, ...stops.map((stop) => stop.address)]) {
        await openPage(page, address);
        looks.set(address, await page.evaluate(lookOfPage));
    }
    await page.close();
    return looks;
}

function lookOfPage(): Look {
    const isShown = (element: Element) =>
        element.checkVisibility({ visibilityProperty: true });
    const root = getComputedStyle(document.documentElement);
    const body = getComputedStyle(document.body);
    const shown = (selector: string) =>
        [...document.querySelectorAll(selector)].find(isShown);
    const [dots, main, title] = ['.mesh-dots', 'main', 'h1'].map(shown);
    const heading = title === undefined ? null : getComputedStyle(title);
    return {
        borderRadius: body.getPropertyValue('--radius'),
        dots:
            dots === undefined ? null : getComputedStyle(dots).backgroundImage,
        gutter: root.scrollbarGutter,
        hasOwnScrollBar: shown('.page-scrollbar') !== undefined,
        headingFont: heading?.fontFamily ?? null,
        headingSize: heading?.fontSize ?? null,
        headingSpacing: heading?.letterSpacing ?? null,
        headingWeight: heading?.fontWeight ?? null,
        ink: body.getPropertyValue('--ink-nav'),
        mainPadding:
            main === undefined
                ? null
                : getComputedStyle(main).scrollPaddingBottom,
        padding: root.scrollPaddingBottom,
        scrollBar: root.scrollbarWidth,
        serif: body.getPropertyValue('--font-serif'),
        sidebar: body.getPropertyValue('--sidebar'),
        title: title?.textContent ?? null,
    };
}

async function walkThereAndBack(
    page: Page,
    walk: Walk,
    theme: ColorMode,
): Promise<void> {
    const context = page.context();
    await context.addInitScript(
        (mode) => localStorage.setItem('theme', mode),
        theme,
    );
    const looks = await freshLooks(context, walk);
    await openPage(page, walk.start);
    await expect(page.locator('html')).toContainClass(theme);
    for (const { address, arrive, leftBehind } of walk.stops) {
        await arrive(page);
        await expectFreshLook(page, address, looks);
        if (leftBehind === undefined) continue;
        await expect(page.locator(leftBehind).first()).toBeAttached();
        await expect(
            page.locator(leftBehind).filter({ visible: true }),
        ).toHaveCount(0);
    }
    const addresses = [walk.start, ...walk.stops.map(({ address }) => address)];
    for (const address of addresses.slice(0, -1).toReversed()) {
        await page.goBack();
        await expectFreshLook(page, address, looks);
    }
    for (const address of addresses.slice(1)) {
        await page.goForward();
        await expectFreshLook(page, address, looks);
    }
}

for (const theme of [ColorMode.Dark, ColorMode.Light]) {
    test(`public pages look new after Back and Forward in ${theme}`, async ({
        page,
    }) => {
        await walkThereAndBack(page, PUBLIC_WALK, theme);
    });

    rootTest(
        `private pages look new after Back and Forward in ${theme}`,
        PRIVATE,
        async ({ page }) => {
            await walkThereAndBack(page, PRIVATE_WALK, theme);
        },
    );
}

for (const opening of PRESSED_OPENINGS) {
    const title = `${opening.name} is gone after Back and Forward`;
    if (opening.isPrivate === true)
        rootTest(title, PRIVATE, async ({ page }) => {
            await expectClosedAfterBack(page, opening);
        });
    else
        test(title, async ({ page }) => {
            await expectClosedAfterBack(page, opening);
        });
}

for (const { address, name, part, trigger, widths } of EARLY_OPENINGS) {
    test(`an early press opens ${name} once`, async ({ page }) => {
        const code = Promise.withResolvers<undefined>();
        await page.route('**/*', async (route) => {
            const { pathname } = new URL(route.request().url());
            if (pathname.endsWith('.js')) await code.promise;
            await route.continue();
        });
        await page.setViewportSize({
            height: HEIGHT,
            width: Math.max(...widths),
        });
        await page.goto(address, { waitUntil: 'commit' });
        const button = trigger(page);
        await expect(button).toBeVisible();
        const changes = await page.evaluateHandle(() => {
            const states: (null | string)[] = [];
            new MutationObserver((records) => {
                for (const { target } of records)
                    if (target instanceof HTMLButtonElement)
                        states.push(target.getAttribute('aria-expanded'));
            }).observe(document, {
                attributeFilter: ['aria-expanded'],
                subtree: true,
            });
            return states;
        });
        await button.click();
        await page.mouse.move(0, HEIGHT - 1);
        await expect(page.locator(part)).toHaveCount(0);
        code.resolve(undefined);
        await expect(page.locator(part)).toContainText(/\S/u);
        await settle(page);
        await expect(page.locator(part)).toBeVisible();
        expect(await changes.evaluate((states) => states)).toEqual(['true']);
    });
}
