import { afterEach, expect, it } from 'vitest';

import { holdPageUnderMenu } from '~/lib/site/wheelOverMenu';

const DOWN = { bubbles: true, cancelable: true, deltaY: 100 };
const MENU = '<div role="menu"><p></p></div>';

afterEach(() => {
    document.body.replaceChildren();
});

function turnOver(
    markup: string,
    event: Event = new WheelEvent('wheel', DOWN),
) {
    document.body.innerHTML = markup;
    for (const list of document.querySelectorAll('[data-long]'))
        Object.defineProperties(list, {
            clientHeight: { value: 100 },
            scrollHeight: { value: 300 },
        });
    let isHeld = false;
    document.addEventListener(
        event.type,
        (turned) => {
            isHeld = holdPageUnderMenu(turned);
        },
        { once: true },
    );
    document.querySelector('p')?.dispatchEvent(event);
    return { isHeld, isStopped: event.defaultPrevented };
}

it.each([
    ['a menu', MENU],
    ['a window', '<div role="dialog"><p></p></div>'],
    [
        'the panel of the main menu',
        '<div data-slot="navigation-menu-viewport"><p></p></div>',
    ],
])('keeps the page still over %s with nothing to scroll', (_name, markup) => {
    expect(turnOver(markup)).toEqual({ isHeld: true, isStopped: true });
});

it('lets a long menu scroll by itself', () => {
    const list = '<div data-long style="overflow-y: auto"><p></p></div>';
    expect(turnOver(`<div role="menu">${list}</div>`)).toEqual({
        isHeld: true,
        isStopped: false,
    });
});

it('leaves the wheel on the page alone', () => {
    expect(turnOver('<main><p></p></main>')).toEqual({
        isHeld: false,
        isStopped: false,
    });
});

it.each([
    ['a finger', () => new Event('touchstart', DOWN)],
    [
        'a swipe to the side',
        () => new WheelEvent('wheel', { ...DOWN, deltaX: 300 }),
    ],
    [
        'zooming',
        () => {
            const event = new WheelEvent('wheel', DOWN);
            Object.defineProperty(event, 'ctrlKey', { value: true });
            return event;
        },
    ],
])('leaves %s over a menu to the browser', (_name, turn) => {
    expect(turnOver(MENU, turn())).toEqual({ isHeld: true, isStopped: false });
});
