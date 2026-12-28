import { act, useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { useHoverMenu } from '~/components/useHoverMenu';

const CLOSING = 'example-closing';
const LONGER_THAN_THE_DELAYS_MS = 200;

let root: Root;

function ExampleMenu() {
    const { content, menu, opened, trigger } = useHoverMenu();
    const { onCloseAutoFocus } = content;
    const list = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const lifetime = new AbortController();
        list.current?.addEventListener(
            CLOSING,
            (event) => onCloseAutoFocus?.(event),
            { signal: lifetime.signal },
        );
        return () => lifetime.abort();
    }, [onCloseAutoFocus]);
    return (
        <>
            <Button id="first" type="button">
                First
            </Button>
            <Input aria-label="Second" id="second" />
            <div contentEditable id="note" suppressContentEditableWarning />
            <Button
                id="trigger"
                onPointerDown={trigger.onPointerDown}
                onPointerEnter={trigger.onPointerEnter}
                onPointerLeave={trigger.onPointerLeave}
                type="button"
            >
                Menu
            </Button>
            <Button
                id="arrive"
                onClick={() => opened.setOpenedAt(null)}
                type="button"
            >
                Arrive
            </Button>
            <div
                data-open={menu.open}
                id="list"
                ref={list}
                role="menu"
                tabIndex={-1}
            />
        </>
    );
}

function focus(id: string): void {
    document.querySelector<HTMLElement>(`#${id}`)?.focus();
}

function movePointer(type: 'pointerout' | 'pointerover'): void {
    act(() => {
        document.querySelector('#trigger')?.dispatchEvent(
            new PointerEvent(type, {
                bubbles: true,
                pointerType: 'mouse',
                relatedTarget: document.body,
            }),
        );
        vi.advanceTimersByTime(LONGER_THAN_THE_DELAYS_MS);
    });
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers({ toFake: ['clearTimeout', 'setTimeout'] });
    const container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => root.render(<ExampleMenu />));
});

afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it.each([
    ['gives the focus back to the button it came from', 'list', 'first'],
    [
        'leaves the cursor in the field the person is in by then',
        'second',
        'second',
    ],
])('a menu the mouse has left %s', (_name, focusedAtTheEnd, expected) => {
    act(() => focus('first'));
    movePointer('pointerover');
    act(() => focus('list'));
    movePointer('pointerout');
    act(() => focus(focusedAtTheEnd));
    act(() => {
        document
            .querySelector('#list')
            ?.dispatchEvent(new Event(CLOSING, { cancelable: true }));
    });
    expect(document.activeElement?.id).toBe(expected);
});

it.each([
    ['opens under the mouse', 'first', 'true'],
    ['stays closed while somebody types in a field', 'second', 'false'],
    ['stays closed while somebody writes a note', 'note', 'false'],
])('a menu %s', (_name, focused, expected) => {
    act(() => focus(focused));
    movePointer('pointerover');
    expect(document.querySelector<HTMLElement>('#list')?.dataset.open).toBe(
        expected,
    );
    expect(document.activeElement?.id).toBe(focused);
});

it('answers a press after the page has closed it under the mouse', () => {
    const press = () => {
        const event = new PointerEvent('pointerdown', {
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            document.querySelector('#trigger')?.dispatchEvent(event);
        });
        return event;
    };
    movePointer('pointerover');
    expect(press().defaultPrevented).toBe(true);
    act(() => document.querySelector<HTMLElement>('#arrive')?.click());
    expect(press().defaultPrevented).toBe(false);
});
