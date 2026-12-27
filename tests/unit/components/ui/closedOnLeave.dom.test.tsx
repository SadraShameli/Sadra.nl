import { act, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { settle, unmountAll } from '~tests/unit/app/auth/authScreen';
import {
    type LeavablePage,
    openLeavablePage,
} from '~tests/unit/components/leavablePage';

import { ConfirmDialog } from '~/components/ui/confirm-dialog';
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogTrigger,
} from '~/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '~/components/ui/popover';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
} from '~/components/ui/select';
import { Sheet, SheetContent, SheetTitle } from '~/components/ui/sheet';

const WINDOW = '[data-state="open"][role]:not(button)';

const WINDOWS: Readonly<Record<string, () => ReactNode>> = {
    'a confirmation': () => (
        <ConfirmDialog
            confirmLabel="Delete"
            description="Gone for good"
            onConfirm={vi.fn()}
            title="Delete it?"
        >
            <button type="button">Open</button>
        </ConfirmDialog>
    ),
    'a dialog': () => (
        <Dialog>
            <DialogTrigger>Open</DialogTrigger>
            <DialogContent aria-describedby={undefined}>
                <DialogTitle>Inputs</DialogTitle>
            </DialogContent>
        </Dialog>
    ),
    'a menu': () => (
        <DropdownMenu>
            <DropdownMenuTrigger>Open</DropdownMenuTrigger>
            <DropdownMenuContent>
                <DropdownMenuItem>Item</DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    ),
    'a popover': () => (
        <Popover>
            <PopoverTrigger>Open</PopoverTrigger>
            <PopoverContent aria-label="About">Text</PopoverContent>
        </Popover>
    ),
    'a select list': () => (
        <Select defaultValue="one">
            <SelectTrigger aria-label="Choice" />
            <SelectContent>
                <SelectItem value="one">One</SelectItem>
            </SelectContent>
        </Select>
    ),
};

let page: LeavablePage;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});

afterEach(async () => {
    page.close();
    await unmountAll();
    vi.unstubAllGlobals();
});

async function pressTrigger(): Promise<void> {
    const trigger = document.querySelector('button');
    if (trigger === null) throw new Error('no trigger');
    await act(async () => {
        const press = { bubbles: true, button: 0, pointerType: 'mouse' };
        trigger.dispatchEvent(new PointerEvent('pointerdown', press));
        trigger.click();
        await settle();
    });
}

it.each(Object.entries(WINDOWS))(
    '%s is closed after Back and Forward, and opens again',
    async (_name, drawPage) => {
        page = await openLeavablePage(drawPage);
        await pressTrigger();
        expect(document.querySelector(WINDOW)).not.toBeNull();
        await page.leave();
        await page.show();
        expect(document.querySelector(WINDOW)).toBeNull();
        await pressTrigger();
        expect(document.querySelector(WINDOW)).not.toBeNull();
    },
);

it('leaves a window alone that its page holds open', async () => {
    page = await openLeavablePage(() => (
        <Sheet open>
            <SheetContent aria-describedby={undefined}>
                <SheetTitle>Held</SheetTitle>
            </SheetContent>
        </Sheet>
    ));
    await page.leave();
    await page.show();
    expect(document.querySelector(WINDOW)).not.toBeNull();
});
