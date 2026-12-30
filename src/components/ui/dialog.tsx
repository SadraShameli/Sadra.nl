'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type * as React from 'react';

import { Button } from '~/components/ui/button';
import { DIALOG_SIZE_CLASS } from '~/components/ui/dialog-size';
import { showFocused } from '~/components/ui/show-focused';
import { useClosedOnLeave } from '~/components/ui/use-closed-on-leave';
import { useReturnFocus } from '~/components/ui/use-return-focus';
import { WINDOW_BUTTONS_CLASS } from '~/components/ui/window-buttons';
import { cn } from '~/lib/utilities';

function Dialog({
    ...properties
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
    return (
        <DialogPrimitive.Root
            data-slot="dialog"
            {...properties}
            {...useClosedOnLeave(properties)}
        />
    );
}

function DialogClose({
    ...properties
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
    return <DialogPrimitive.Close data-slot="dialog-close" {...properties} />;
}

function DialogContent({
    children,
    className,
    onCloseAutoFocus,
    onCloseClick,
    onOpenAutoFocus,
    showCloseButton = true,
    ...properties
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
    onCloseClick?: React.MouseEventHandler<HTMLButtonElement>;
    showCloseButton?: boolean;
}) {
    const t = useTranslations('common.actions');
    const focus = useReturnFocus({ onCloseAutoFocus, onOpenAutoFocus });
    return (
        <DialogPortal data-slot="dialog-portal">
            <DialogOverlay />
            <DialogPrimitive.Content
                {...focus}
                className={cn(
                    'z-50 flex flex-col gap-(--dialog-gap) rounded-xl border border-border bg-card p-(--dialog-pad) text-card-foreground shadow-2xl duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:max-w-[var(--task-width,32rem)]',
                    '[--dialog-gap:--spacing(4)] [--dialog-pad:--spacing(6)]',
                    'has-data-[slot=dialog-footer]:[--bars-below:5rem] has-data-[slot=dialog-header]:[--bars-above:7rem]',
                    DIALOG_SIZE_CLASS,
                    className,
                )}
                data-slot="dialog-content"
                onFocus={showFocused}
                {...properties}
            >
                {children}
                {showCloseButton && (
                    <div className="sticky top-0 z-20 order-first -mb-(--dialog-gap) h-0 shrink-0 self-end [--bars-above:0px]">
                        <DialogPrimitive.Close
                            className="absolute -top-0.5 -right-2 flex size-8 items-center justify-center rounded-md text-ink-muted transition-colors before:absolute before:-inset-1 hover:text-ink disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0"
                            data-slot="dialog-close"
                            onClick={onCloseClick}
                        >
                            <XIcon />
                            <span className="sr-only">{t('close')}</span>
                        </DialogPrimitive.Close>
                    </div>
                )}
            </DialogPrimitive.Content>
        </DialogPortal>
    );
}

function DialogDescription({
    className,
    ...properties
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
    return (
        <DialogPrimitive.Description
            className={cn('text-sm text-muted-foreground', className)}
            data-slot="dialog-description"
            {...properties}
        />
    );
}

function DialogFooter({
    children,
    className,
    showCloseButton = false,
    ...properties
}: React.ComponentProps<'div'> & {
    showCloseButton?: boolean;
}) {
    const t = useTranslations('common.actions');
    return (
        <div
            className={cn(
                WINDOW_BUTTONS_CLASS,
                'sticky -bottom-(--dialog-pad) z-10 -mx-(--dialog-pad) -mb-(--dialog-pad) shrink-0 bg-card px-(--dialog-pad) pt-1 pb-(--dialog-pad) [--bars-below:0px]',
                'before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-3 before:bg-linear-to-t before:from-card before:to-transparent',
                className,
            )}
            data-slot="dialog-footer"
            {...properties}
        >
            {children}
            {showCloseButton && (
                <DialogPrimitive.Close asChild>
                    <Button variant="outline">{t('close')}</Button>
                </DialogPrimitive.Close>
            )}
        </div>
    );
}

function DialogHeader({
    className,
    ...properties
}: React.ComponentProps<'div'>) {
    return (
        <div
            className={cn(
                'sticky -top-(--dialog-pad) z-10 -mx-(--dialog-pad) -mt-(--dialog-pad) flex shrink-0 flex-col gap-2 bg-card px-(--dialog-pad) pt-(--dialog-pad) pb-1 [--bars-above:0px] *:data-[slot=dialog-title]:pr-8',
                'after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:bg-linear-to-b after:from-card after:to-transparent',
                className,
            )}
            data-slot="dialog-header"
            {...properties}
        />
    );
}

function DialogOverlay({
    className,
    ...properties
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
    return (
        <DialogPrimitive.Overlay
            className={cn(
                'fixed inset-0 z-50 bg-dim data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
                className,
            )}
            data-slot="dialog-overlay"
            {...properties}
        />
    );
}

function DialogPortal({
    ...properties
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
    return <DialogPrimitive.Portal data-slot="dialog-portal" {...properties} />;
}

function DialogTitle({
    className,
    ...properties
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
    return (
        <DialogPrimitive.Title
            className={cn('text-lg font-semibold', className)}
            data-slot="dialog-title"
            {...properties}
        />
    );
}

function DialogTrigger({
    ...properties
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
    return (
        <DialogPrimitive.Trigger data-slot="dialog-trigger" {...properties} />
    );
}

export {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogOverlay,
    DialogPortal,
    DialogTitle,
    DialogTrigger,
};
