import { expect, type JSHandle, type Page, test } from '@playwright/test';

import { DEFAULT_LOCALE, Locale } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { routes } from '~/lib/site/routes';

import { expectAccessible, walkWithTab } from './accessibility';
import { showTheme, THEMES } from './support/pageAccess';
import { partsTooWide } from './support/pageWidth';
import { PRIVATE, rootTest } from './support/rootSession';
import {
    COMPUTER_WIDTH,
    OpenedPart,
    type Opening,
    OPENINGS,
    openPart,
    openRoute,
    PHONE_WIDTH,
} from './support/sitePages';

const LOW_SCREEN = 600;
const MOTIONS = ['no-preference', 'reduce'] as const;
const NAMED_PARTS: ReadonlySet<OpenedPart> = new Set([
    OpenedPart.Menu,
    OpenedPart.Window,
]);

type MovedParts = () => string[];

interface ScrollBar {
    readonly canScroll: boolean;
    readonly hasOwnBar: boolean;
    readonly width: number;
}

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

async function closePart(page: Page, { part }: Opening): Promise<void> {
    await page.keyboard.press('Escape');
    await expect(page.locator(part).filter({ visible: true })).toHaveCount(0);
    await finishMovement(page);
}

async function expectAccessibleOpening(
    page: Page,
    opening: Opening,
): Promise<void> {
    await page.mouse.move(0, LOW_SCREEN - 1);
    const part = await openPart(page, opening);
    if (NAMED_PARTS.has(opening.part))
        await expect(part).toHaveAccessibleName(/\S/u);
    for (const theme of THEMES) {
        await showTheme(page, theme);
        await expectAccessible(page, { within: opening.part });
        if (opening.keepsFocus === true) await walkWithTab(page);
    }
    await closePart(page, opening);
}

async function expectGoodOpening(page: Page, opening: Opening): Promise<void> {
    const [firstWidth = COMPUTER_WIDTH] = opening.widths;
    await page.setViewportSize({ height: LOW_SCREEN, width: firstWidth });
    await openRoute(page, opening.address, DEFAULT_LOCALE);
    for (const width of opening.widths) {
        await page.setViewportSize({ height: LOW_SCREEN, width });
        for (const reducedMotion of MOTIONS) {
            const place = `${reducedMotion} at ${String(width)}`;
            await test.step(place, async () => {
                await page.emulateMedia({ reducedMotion });
                const hasOwnBar =
                    reducedMotion === 'no-preference' &&
                    opening.address === routes.contact;
                await expectStillPage(page, opening, hasOwnBar);
            });
        }
        await expectAccessibleOpening(page, opening);
    }
}

async function expectStillPage(
    page: Page,
    opening: Opening,
    hasOwnBar: boolean,
): Promise<void> {
    const readBar = () => page.evaluate(readScrollBar);
    await page.mouse.move(0, LOW_SCREEN - 1);
    await expect.poll(readBar).toMatchObject({ canScroll: true, hasOwnBar });
    await scrollDown(page);
    await opening.trigger(page).scrollIntoViewIfNeeded();
    const moved = await watchStillPage(page);
    const movedParts = () => moved.evaluate((find) => find());
    const bar = await readBar();

    await openPart(page, opening);
    await finishMovement(page);
    expect(await movedParts(), 'while open').toEqual([]);
    expect(await readBar()).toEqual(bar);
    expect(await page.evaluate(partsTooWide)).toEqual([]);

    await closePart(page, opening);
    expect(await movedParts(), 'after closing').toEqual([]);
    expect(await readBar()).toEqual(bar);
}

async function finishMovement(page: Page): Promise<void> {
    await page.evaluate(async () => {
        const ending = document
            .getAnimations()
            .filter(
                ({ effect, playState, timeline }) =>
                    playState === 'running' &&
                    timeline instanceof DocumentTimeline &&
                    Number.isFinite(effect?.getComputedTiming().endTime),
            );
        await Promise.allSettled(ending.map(({ finished }) => finished));
        await new Promise(requestAnimationFrame);
    });
}

function readScrollBar(): ScrollBar {
    const { body, documentElement: root } = document;
    const main = document.querySelector('main');
    const isPanel =
        main !== null && getComputedStyle(main).overflowY === 'auto';
    const scroller = isPanel ? main : root;
    const outerWidth = isPanel ? main.offsetWidth : window.innerWidth;
    return {
        canScroll:
            scroller.scrollHeight > scroller.clientHeight &&
            ![root, body, scroller].some((part) =>
                ['clip', 'hidden'].includes(getComputedStyle(part).overflowY),
            ),
        hasOwnBar:
            document
                .querySelector('.page-scrollbar')
                ?.checkVisibility({ visibilityProperty: true }) ?? false,
        width: outerWidth - scroller.clientWidth,
    };
}

async function scrollDown(page: Page): Promise<void> {
    await page.evaluate(() => {
        for (const part of [
            document.documentElement,
            document.querySelector('main'),
        ])
            part?.scrollTo({ behavior: 'instant', top: 80 });
    });
}

function watchPlaces(): MovedParts {
    const leastPixels = 0.5;
    const placeOf = (element: Element) => {
        const { height, left, top, width } = element.getBoundingClientRect();
        return [height, left, top, width];
    };
    const places = [
        ...document.querySelectorAll(
            'a, button, footer, h1, h2, h3, input, label, main, p',
        ),
    ]
        .filter((element) =>
            element.checkVisibility({ visibilityProperty: true }),
        )
        .map((element) => ({ element, place: placeOf(element) }));
    return () =>
        places
            .filter(({ element, place }) => {
                const now = placeOf(element);
                return place.some(
                    (side, index) =>
                        Math.abs(side - (now[index] ?? 0)) > leastPixels,
                );
            })
            .map(({ element }) => element.outerHTML.slice(0, 120));
}

async function watchStillPage(page: Page): Promise<JSHandle<MovedParts>> {
    let moved = await page.evaluateHandle(watchPlaces);
    await expect(async () => {
        moved = await page.evaluateHandle(watchPlaces);
        await finishMovement(page);
        expect(await moved.evaluate((find) => find())).toEqual([]);
    }).toPass({ timeout: 10_000 });
    return moved;
}

for (const opening of OPENINGS) {
    const title = `${opening.name} moves nothing and is accessible`;
    if (opening.isPrivate === true)
        rootTest(title, PRIVATE, async ({ page }) => {
            await expectGoodOpening(page, opening);
        });
    else
        test(title, async ({ page }) => {
            await expectGoodOpening(page, opening);
        });
}

test('the phone menu takes the keyboard in and gives it back', async ({
    page,
}) => {
    await page.setViewportSize({ height: LOW_SCREEN, width: PHONE_WIDTH });
    await openRoute(page, routes.contact, DEFAULT_LOCALE);
    const menu = page.getByRole('dialog', { exact: true, name: 'Main' });
    await page.getByRole('button', { name: 'Open menu' }).focus();
    await page.keyboard.press('Enter');
    await expect(menu.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(menu.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(
        page.getByRole('button', { name: 'Open menu' }),
    ).toBeFocused();
});

test('the page keeps its width while the Dutch language menu is open', async ({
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
