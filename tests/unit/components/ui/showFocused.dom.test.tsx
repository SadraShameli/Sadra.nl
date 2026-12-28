import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, type Mock, vi } from 'vitest';

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '~/components/ui/dialog';

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

function openWindow(): { readonly close: () => void; readonly shown: Mock } {
    const shown = vi
        .spyOn(Element.prototype, 'scrollIntoView')
        .mockImplementation(() => undefined);
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    act(() =>
        root.render(
            <Dialog open>
                <DialogContent showCloseButton={false}>
                    <DialogTitle>Inputs</DialogTitle>
                    <DialogDescription>Example</DialogDescription>
                    <button id="first" type="button">
                        First
                    </button>
                    <button id="last" type="button">
                        Last
                    </button>
                </DialogContent>
            </Dialog>,
        ),
    );
    return { close: () => act(() => root.unmount()), shown };
}

it('a window brings the control into view that Tab comes back to', () => {
    const { close, shown } = openWindow();
    const last = document.querySelector<HTMLElement>('#last');
    act(() => last?.focus());
    shown.mockClear();
    act(() => {
        last?.dispatchEvent(
            new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }),
        );
    });
    expect(document.activeElement?.id).toBe('first');
    expect(shown.mock.contexts).toEqual([document.activeElement]);
    close();
});

it('a window stays where it is when the browser gives the focus back', () => {
    const { close, shown } = openWindow();
    const last = document.querySelector<HTMLElement>('#last');
    act(() => last?.focus());
    shown.mockClear();
    act(() => {
        last?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    });
    expect(shown).not.toHaveBeenCalled();
    close();
});
