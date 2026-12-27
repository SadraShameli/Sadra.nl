import { expect, type JSHandle, type Page, test } from '@playwright/test';

import { DEFAULT_LOCALE, type Locale, LOCALES } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { routes } from '~/lib/site/routes';

import { signInAsRoot } from './support/rootSession';
import {
    OPENINGS,
    openPart,
    openRoute,
    PRIVATE_ROUTES,
    PUBLIC_ROUTES,
} from './support/sitePages';

const LOW_SCREEN = 600;
const MOTIONS = ['no-preference', 'reduce'] as const;
const USUAL_SCREEN = 900;
const WIDTHS = [
    320, 360, 390, 430, 560, 767, 768, 1023, 1024, 1199, 1200, 1440,
];

type MovedParts = () => string[];

interface ScrollBar {
    readonly canScroll: boolean;
    readonly hasOwnBar: boolean;
    readonly width: number;
}

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });
test.describe.configure({ timeout: 90_000 });

async function expectFit(
    page: Page,
    route: string,
    locale: Locale,
): Promise<void> {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openRoute(page, route, locale);
    for (const width of WIDTHS) {
        await page.setViewportSize({ height: USUAL_SCREEN, width });
        await expect
            .poll(() => page.evaluate(partsTooWide), {
                message: `${localizedPath(route, locale)} at ${String(width)}`,
            })
            .toEqual([]);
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

function partsTooWide(): string[] {
    const frames =
        'html, #main-content, [role="dialog"], [role="listbox"], [role="menu"]';
    const roundingPixels = 1;
    const screen = document.documentElement.clientWidth;
    const edgesOf = (element: Element): DOMRect | null => {
        for (
            let box: Element | null = element;
            box !== null && !box.matches(frames);
            box = box.parentElement
        ) {
            const { overflowX, textOverflow } = getComputedStyle(box);
            if (textOverflow === 'ellipsis') return box.getBoundingClientRect();
            const isOnlyRead = overflowX === 'hidden' && box.clientWidth <= 1;
            const scrollsSideways =
                ['auto', 'scroll'].includes(overflowX) &&
                box.scrollWidth > box.clientWidth;
            if (isOnlyRead || scrollsSideways) return null;
        }
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect();
    };
    const wideFrames = [...document.querySelectorAll(frames)]
        .filter(
            ({ clientWidth, scrollWidth }) =>
                scrollWidth > clientWidth + roundingPixels,
        )
        .map(({ clientWidth, id, scrollWidth, tagName }) =>
            [tagName, id, scrollWidth, 'in', clientWidth].join(' '),
        );
    const wideTexts = [...document.querySelectorAll('body *')]
        .filter(
            (element) =>
                element.checkVisibility({
                    opacityProperty: true,
                    visibilityProperty: true,
                }) &&
                element.closest('[aria-hidden="true"], svg') === null &&
                [...element.childNodes].some(
                    (node) =>
                        node.nodeType === Node.TEXT_NODE &&
                        node.textContent?.trim() !== '',
                ),
        )
        .flatMap((element) => {
            const edges = edgesOf(element);
            if (edges === null) return [];
            const { left, right } = edges;
            const isWithin =
                left >= -roundingPixels && right <= screen + roundingPixels;
            const text = element.textContent.slice(0, 60);
            return isWithin ? [] : [[text, left, 'to', right].join(' ')];
        });
    return [...wideFrames, ...wideTexts];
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

for (const locale of LOCALES) {
    for (const route of PUBLIC_ROUTES) {
        const address = localizedPath(route, locale);
        test(`${address} is never wider than the screen`, async ({ page }) => {
            await expectFit(page, route, locale);
        });
    }

    for (const route of PRIVATE_ROUTES) {
        const address = localizedPath(route, locale);
        test(`${address} is never wider than the screen`, async ({
            baseURL = '',
            page,
        }) => {
            test.skip(
                process.env.E2E_ROOT_EMAIL === undefined,
                'Requires a root account',
            );
            await signInAsRoot(page, baseURL);
            await expectFit(page, route, locale);
        });
    }
}

for (const opening of OPENINGS) {
    for (const reducedMotion of MOTIONS) {
        test(`${opening.name} moves nothing with ${reducedMotion}`, async ({
            baseURL = '',
            page,
        }) => {
            test.skip(
                opening.isPrivate === true &&
                    process.env.E2E_ROOT_EMAIL === undefined,
                'Requires a root account',
            );
            if (opening.isPrivate === true) await signInAsRoot(page, baseURL);
            await page.emulateMedia({ reducedMotion });
            const hasOwnBar =
                reducedMotion === 'no-preference' &&
                opening.address === routes.contact;
            for (const width of opening.widths) {
                await page.setViewportSize({ height: LOW_SCREEN, width });
                await openRoute(page, opening.address, DEFAULT_LOCALE);
                await scrollDown(page);
                await opening.trigger(page).scrollIntoViewIfNeeded();
                const moved = await watchStillPage(page);
                const movedParts = () => moved.evaluate((find) => find());
                const bar = await page.evaluate(readScrollBar);
                expect(bar).toMatchObject({ canScroll: true, hasOwnBar });

                const part = await openPart(page, opening);
                await finishMovement(page);
                expect(await movedParts(), 'while open').toEqual([]);
                expect(await page.evaluate(readScrollBar)).toEqual(bar);
                expect(await page.evaluate(partsTooWide)).toEqual([]);

                await page.keyboard.press('Escape');
                await expect(part).toHaveCount(0);
                await finishMovement(page);
                expect(await movedParts(), 'after closing').toEqual([]);
                expect(await page.evaluate(readScrollBar)).toEqual(bar);
            }
        });
    }
}
