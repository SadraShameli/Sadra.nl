import { act, Activity, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FormDialog } from '~/components/FormDialog';
import { NavigationBlockerProvider } from '~/components/NavigationBlocker';
import { discardShownVisit } from '~/components/pageVisit';
import { Dialog, DialogTrigger } from '~/components/ui/dialog';
import { useOnLeave } from '~/components/useOnLeave';

import { dialogButton, isDialogOpen, typeInto } from './formDialog';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

function Editor({ isSaving }: { readonly isSaving: boolean }) {
    const [isOpen, setIsOpen] = useState(false);
    useOnLeave(() => setIsOpen(false));
    const form = useForm({ defaultValues: { name: 'Old' } });
    return (
        <Dialog onOpenChange={setIsOpen} open={isOpen}>
            <DialogTrigger>Edit</DialogTrigger>
            <FormDialog
                form={form}
                onCancel={() => setIsOpen(false)}
                onSubmit={vi.fn()}
                pending={isSaving}
                submitLabel="Save"
                title="Rename"
            >
                <input {...form.register('name')} id="name" />
            </FormDialog>
        </Dialog>
    );
}

const WAYS_OUT: readonly [string, () => Promise<void>][] = [
    [
        'Escape',
        () =>
            settle(() => {
                document.activeElement?.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        bubbles: true,
                        cancelable: true,
                        key: 'Escape',
                    }),
                );
            }),
    ],
    [
        'a click outside',
        () =>
            settle(() => {
                const overlay = document.querySelector<HTMLElement>(
                    '[data-slot="dialog-overlay"]',
                );
                overlay?.dispatchEvent(
                    new PointerEvent('pointerdown', {
                        bubbles: true,
                        button: 0,
                        pointerType: 'mouse',
                    }),
                );
                if (document.activeElement instanceof HTMLElement) {
                    document.activeElement.blur();
                }
                overlay?.click();
            }),
    ],
    [
        'the close button',
        () =>
            settle(() => {
                dialogButton('Close').click();
            }),
    ],
    [
        'Cancel',
        () =>
            settle(() => {
                dialogButton('Cancel').click();
            }),
    ],
];

function answer(label: string): Promise<void> {
    return settle(() => {
        [
            ...document.querySelectorAll<HTMLButtonElement>(
                '[role="alertdialog"] button',
            ),
        ]
            .find((button) => button.textContent === label)
            ?.click();
    });
}

function isUnloadHeld(): boolean {
    return !dispatchEvent(new Event('beforeunload', { cancelable: true }));
}

function nameField(): HTMLInputElement {
    const field = document.querySelector<HTMLInputElement>('#name');
    if (field === null) throw new Error('no name field');
    return field;
}

function question(): string | undefined {
    return document.querySelector('[role="alertdialog"]')?.textContent;
}

async function settle(action: () => void): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        action();
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

describe('closing a form dialog', () => {
    let container: HTMLDivElement;
    let root: Root;

    function draw(isSaving = false, mode: 'hidden' | 'visible' = 'visible') {
        act(() => {
            root.render(
                <NavigationBlockerProvider>
                    <Activity mode={mode}>
                        <Editor isSaving={isSaving} />
                    </Activity>
                </NavigationBlockerProvider>,
            );
        });
    }

    async function leaveAndReturn(): Promise<void> {
        draw(false, 'hidden');
        await settle(() => draw());
    }

    async function open(isSaving = false) {
        draw(isSaving);
        const trigger = container.querySelector('button');
        trigger?.focus();
        await settle(() => trigger?.click());
        nameField().focus();
    }

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => {
            root.unmount();
        });
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    it('holds the page while the window has changes', async () => {
        await open();
        expect(isUnloadHeld()).toBe(false);
        typeInto(nameField(), 'New');
        expect(isUnloadHeld()).toBe(true);
        await settle(() => dialogButton('Cancel').click());
        await answer('Discard');
        expect(isUnloadHeld()).toBe(false);
    });

    it('still has the changes after Back in a browser that cannot ask first', async () => {
        await open();
        typeInto(nameField(), 'New');
        await leaveAndReturn();
        expect(isDialogOpen()).toBe(true);
        expect(nameField().value).toBe('New');
        expect(isUnloadHeld()).toBe(true);
    });

    it.each([
        ['nothing was changed', false],
        ['the changes were thrown away on the way out', true],
    ])('is closed after Back when %s', async (_name, isDiscarded) => {
        await open();
        if (isDiscarded) {
            typeInto(nameField(), 'New');
            discardShownVisit();
        }
        await leaveAndReturn();
        expect(isDialogOpen()).toBe(false);
        await settle(() => container.querySelector('button')?.click());
        expect(nameField().value).toBe('Old');
    });

    describe.each(WAYS_OUT)('with %s', (_name, leave) => {
        it('closes at once without changes', async () => {
            await open();
            await leave();
            expect(question()).toBeUndefined();
            expect(isDialogOpen()).toBe(false);
        });

        it('asks first when there are changes, and keeps them', async () => {
            await open();
            typeInto(nameField(), 'New');
            await leave();
            expect(question()).toContain('Discard your changes?');
            await answer('Keep editing');
            expect(question()).toBeUndefined();
            expect(isDialogOpen()).toBe(true);
            expect(nameField().value).toBe('New');
            await vi.waitFor(() => {
                expect(document.activeElement).toBe(nameField());
            });
        });

        it('drops the changes when told to and gives focus back', async () => {
            await open();
            typeInto(nameField(), 'New');
            await leave();
            await answer('Discard');
            expect(isDialogOpen()).toBe(false);
            await vi.waitFor(() => {
                expect(document.activeElement).toBe(
                    container.querySelector('button'),
                );
            });
            await settle(() => container.querySelector('button')?.click());
            expect(nameField().value).toBe('Old');
        });

        it('stays open while saving', async () => {
            await open(true);
            typeInto(nameField(), 'New');
            await leave();
            expect(question()).toBeUndefined();
            expect(isDialogOpen()).toBe(true);
        });
    });
});
