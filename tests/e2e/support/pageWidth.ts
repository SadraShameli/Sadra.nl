import { expect, type Page } from '@playwright/test';

const HEIGHT = 900;
const LETTER_SIZES = ['100%', '200%'];
const LETTER_WIDTHS = [640, 768, 900, 1024, 1152, 1280];
const WIDTHS = [
    320, 360, 390, 430, 560, 767, 768, 1023, 1024, 1199, 1200, 1440,
];

const softly = expect.configure({ soft: true });

export async function expectFit(page: Page, address: string): Promise<void> {
    for (const width of WIDTHS) {
        await page.setViewportSize({ height: HEIGHT, width });
        await softly
            .poll(() => page.evaluate(partsTooWide), {
                message: `${address} at ${String(width)}`,
            })
            .toEqual([]);
    }
}

export async function expectRoomForLetters(
    page: Page,
    address: string,
): Promise<void> {
    for (const letters of LETTER_SIZES) {
        await page.evaluate((size) => {
            document.documentElement.style.fontSize = size;
        }, letters);
        for (const width of LETTER_WIDTHS) {
            const message = `${address}, ${letters} at ${String(width)}`;
            await page.setViewportSize({ height: HEIGHT, width });
            await softly
                .poll(() => page.evaluate(sidewaysPixels), { message })
                .toBe(0);
            await softly
                .poll(() => page.evaluate(overlappingTexts), { message })
                .toEqual([]);
        }
    }
}

export function partsTooWide(): string[] {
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
    const isOneHeading = (one: Element, other: Element) =>
        one.closest('h1, h2, h3')?.contains(other) === true;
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
                    !isOneHeading(one.element, other.element) &&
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

function sidewaysPixels(): number {
    const { clientWidth, scrollWidth } = document.documentElement;
    return Math.max(0, scrollWidth - clientWidth);
}
