'use client';

import { useTranslations } from 'next-intl';
import {
    type ComponentProps,
    createContext,
    type ReactNode,
    type RefObject,
    use,
    useEffect,
    useRef,
    useState,
} from 'react';

import { useHoldUnsaved } from '~/components/NavigationBlocker';
import { Button } from '~/components/ui/button';
import { ConfirmDialog } from '~/components/ui/confirm-dialog';
import { DialogContent } from '~/components/ui/dialog';

import { holdUnsavedWindow } from './unsavedWindows';

interface EditDialogState {
    readonly askToClose: () => void;
    readonly isSaving: boolean;
}

class EditDialogMissingError extends Error {
    constructor() {
        super('Edit dialog button used outside an EditDialogContent');
        this.name = 'EditDialogMissingError';
    }
}

const EditDialogContext = createContext<EditDialogState | null>(null);

export function EditDialogCancel({
    children,
}: {
    readonly children?: ReactNode;
}) {
    const t = useTranslations('common.actions');
    const dialog = use(EditDialogContext);
    if (dialog === null) throw new EditDialogMissingError();
    return (
        <Button
            disabled={dialog.isSaving}
            onClick={dialog.askToClose}
            type="button"
            variant="outline"
        >
            {children ?? t('cancel')}
        </Button>
    );
}

export function EditDialogContent({
    children,
    holdsSecret = false,
    isDirty,
    isSaving,
    onDiscard,
    ...properties
}: ComponentProps<typeof DialogContent> & {
    readonly holdsSecret?: boolean;
    readonly isDirty: boolean;
    readonly isSaving: boolean;
    readonly onDiscard: () => void;
}) {
    const t = useTranslations('common.discardChanges');
    const [isAsking, setIsAsking] = useState(false);
    const content = useRef<HTMLDivElement>(null);
    const lastFocused = useRef<HTMLElement | null>(null);
    const holdClose = (event: { preventDefault: () => void }) => {
        if (!isDirty && !isSaving) return;
        event.preventDefault();
        if (!isSaving) setIsAsking(true);
    };
    return (
        <DialogContent
            {...properties}
            onBlurCapture={(event) => {
                if (!event.currentTarget.checkVisibility())
                    event.stopPropagation();
            }}
            onCloseClick={holdClose}
            onEscapeKeyDown={holdClose}
            onFocusCapture={({ currentTarget, target }) => {
                if (
                    target instanceof HTMLElement &&
                    currentTarget.contains(target)
                ) {
                    lastFocused.current = target;
                }
            }}
            onPointerDownOutside={holdClose}
            ref={content}
        >
            <HoldUnsaved
                content={content}
                isUnsaved={isDirty}
                staysOnLeave={!holdsSecret}
            />
            <EditDialogContext
                value={{
                    askToClose: () => {
                        if (isDirty) setIsAsking(true);
                        else onDiscard();
                    },
                    isSaving,
                }}
            >
                {children}
            </EditDialogContext>
            <ConfirmDialog
                cancelLabel={t('keepEditing')}
                confirmLabel={t('confirm')}
                description={t('description')}
                onCloseAutoFocus={(event) => {
                    if (lastFocused.current?.isConnected !== true) return;
                    event.preventDefault();
                    lastFocused.current.focus();
                }}
                onConfirm={onDiscard}
                onOpenChange={setIsAsking}
                open={isAsking}
                title={t('title')}
            />
        </DialogContent>
    );
}

function HoldUnsaved({
    content,
    isUnsaved,
    staysOnLeave,
}: {
    readonly content: RefObject<HTMLElement | null>;
    readonly isUnsaved: boolean;
    readonly staysOnLeave: boolean;
}) {
    useHoldUnsaved(isUnsaved);
    useEffect(() => {
        if (!isUnsaved || !staysOnLeave || content.current === null)
            return undefined;
        return holdUnsavedWindow(content.current);
    }, [content, isUnsaved, staysOnLeave]);
    return null;
}
