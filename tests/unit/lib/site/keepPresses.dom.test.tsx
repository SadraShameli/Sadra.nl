import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { keepPresses, PRESSES_READY } from '~/lib/site/keepPresses';

const pressed = vi.fn<(id: string) => void>();

function press(selector: string): MouseEvent {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'isTrusted', { value: true });
    document.querySelector(selector)?.dispatchEvent(event);
    return event;
}

const becomeReady = () => document.dispatchEvent(new Event(PRESSES_READY));

beforeEach(() => {
    pressed.mockReset();
    document.body.innerHTML =
        '<button type="button" id="menu"></button><button type="button" id="other"></button><a href="#x">link</a>';
    for (const button of document.querySelectorAll('button'))
        button.addEventListener('click', () => pressed(button.id));
    keepPresses(PRESSES_READY);
});

afterEach(() => {
    becomeReady();
    document.body.replaceChildren();
});

it('keeps an early press and gives it back once', () => {
    expect(press('#menu').defaultPrevented).toBe(true);
    expect(pressed).not.toHaveBeenCalled();
    becomeReady();
    becomeReady();
    expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
});

it('gives back only the last press', () => {
    press('#menu');
    press('#other');
    becomeReady();
    expect(pressed).toHaveBeenCalledExactlyOnceWith('other');
});

it('leaves links and later presses alone', () => {
    expect(press('a').defaultPrevented).toBe(false);
    becomeReady();
    press('#menu');
    expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
});

it('lets presses through when the code of the page cannot load', () => {
    const script = document.createElement('script');
    document.body.append(script);
    script.dispatchEvent(new Event('error'));
    press('#menu');
    expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
});
