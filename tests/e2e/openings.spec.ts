import { expect, type JSHandle, type Page, test } from '@playwright/test';

import { DEFAULT_LOCALE, Locale } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { routes } from '~/lib/site/routes';

import { expectAccessible } from './accessibility';
import { showTheme, THEMES } from './support/pageAccess';
import { partsTooWide } from './support/pageWidth';
import { resting } from './support/resting';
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

const CONTROLS = 'a[href], button, [role^="menuitem"], [role="option"]';
const LOW_SCREEN = 600;
const PAGE_EDGE = 22;
const MOTIONS = ['no-preference', 'reduce'] as const;
const NAMED_PARTS: ReadonlySet<OpenedPart> = new Set([
    OpenedPart.Menu,
    OpenedPart.Question,
    OpenedPart.Window,
]);
const OTHER_KINDS: readonly Opening[] = [
    {
        address: routes.propCalculator.positionSize,
        name: 'the note at a field',
        part: OpenedPart.Window,
        trigger: (page) =>
            page.getByRole('button', { name: 'About Room left today ($)' }),
        widths: [PHONE_WIDTH, COMPUTER_WIDTH],
    },
    {
        address: routes.home,
        holdsPage: true,
        name: 'the calendar of a phone',
        part: OpenedPart.Window,
        trigger: (page) =>
            page
                .locator('#readings')
                .getByRole('button', { exact: true, name: 'Date' }),
        widths: [PHONE_WIDTH],
    },
];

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

async function expectHeldAtWidths(page: Page, opening: Opening): Promise<void> {
    for (const width of opening.widths) {
        await page.setViewportSize({ height: LOW_SCREEN, width });
        await openRoute(page, opening.address, DEFAULT_LOCALE);
        await expectHeldPage(page, opening);
    }
}

async function expectHeldPage(page: Page, opening: Opening): Promise<void> {
    await scrollDown(page);
    await opening.trigger(page).scrollIntoViewIfNeeded();
    const part = await openPart(page, opening);
    await finishMovement(page);
    await part.evaluate((element, controls) => {
        element
            .querySelector<HTMLElement>(controls)
            ?.focus({ preventScroll: true });
    }, CONTROLS);
    const place = await restingPlace(page);
    const expectSamePlace = async (after: string) => {
        expect(await restingPlace(page), after).toBe(place);
    };

    for (const key of ['PageDown', 'PageUp']) {
        await page.keyboard.press(key);
        await expectSamePlace(key);
    }
    await part.hover();
    await expectStillUnderWheel(page, 'the wheel over it', expectSamePlace);
    if (opening.holdsPage === true) {
        await moveToEdge(page);
        await expectStillUnderWheel(
            page,
            'the wheel beside it',
            expectSamePlace,
        );
    }

    await closePart(page, opening);
    await moveToEdge(page);
    await turnWheel(page, place > 0 ? -LOW_SCREEN : LOW_SCREEN);
    expect(await restingPlace(page), 'once it is closed').not.toBe(place);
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

async function expectStillUnderWheel(
    page: Page,
    name: string,
    expectSamePlace: (after: string) => Promise<void>,
): Promise<void> {
    for (const pixels of [LOW_SCREEN, -LOW_SCREEN]) {
        await turnWheel(page, pixels);
        await expectSamePlace(name);
    }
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

async function moveToEdge(page: Page): Promise<void> {
    const width = page.viewportSize()?.width ?? COMPUTER_WIDTH;
    await page.mouse.move(width - PAGE_EDGE, LOW_SCREEN / 2);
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

async function restingPlace(page: Page): Promise<number> {
    return resting(() =>
        page.evaluate(() =>
            Math.max(
                document.documentElement.scrollTop,
                document.querySelector('main')?.scrollTop ?? 0,
            ),
        ),
    );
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

async function turnWheel(page: Page, pixels: number): Promise<void> {
    const wheel = await page.evaluateHandle(() => ({
        turned: new Promise<void>((resolve) => {
            addEventListener('wheel', () => resolve(), {
                capture: true,
                once: true,
                passive: true,
            });
        }),
    }));
    await page.mouse.wheel(0, pixels);
    await wheel.evaluate(({ turned }) => turned);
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

for (const opening of [...OPENINGS, ...OTHER_KINDS]) {
    const title = `the page behind ${opening.name} stays where it is`;
    if (opening.isPrivate === true)
        rootTest(title, PRIVATE, async ({ page }) => {
            await expectHeldAtWidths(page, opening);
        });
    else
        test(title, async ({ page }) => {
            await expectHeldAtWidths(page, opening);
        });
}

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
