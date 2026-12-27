import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';

let root: Root;

function ExamplePage({ isOpen }: { readonly isOpen: boolean }) {
    return (
        <>
            <Button id="opener" type="button">
                Open
            </Button>
            <Input aria-label="Name" id="name" />
            <Dialog open={isOpen}>
                <DialogContent>
                    <DialogTitle>Window</DialogTitle>
                    <DialogDescription>Example</DialogDescription>
                </DialogContent>
            </Dialog>
        </>
    );
}

function focus(id: string): void {
    document.querySelector<HTMLElement>(`#${id}`)?.focus();
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

it.each([
    ['gives the cursor back to the button that opened it', null, 'opener'],
    ['leaves the cursor in the field the person is in by then', 'name', 'name'],
])('a window that closes %s', async (_name, movedTo, expected) => {
    act(() => root.render(<ExamplePage isOpen={false} />));
    act(() => focus('opener'));
    act(() => root.render(<ExamplePage isOpen />));
    expect(document.activeElement?.closest('[role="dialog"]')).not.toBeNull();
    act(() => root.render(<ExamplePage isOpen={false} />));
    if (movedTo !== null) act(() => focus(movedTo));
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(document.activeElement?.id).toBe(expected);
});
