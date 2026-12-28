import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '~/components/ui/confirm-dialog';

export interface LeaveDialogProperties {
    readonly isOpen: boolean;
    readonly onLeave: () => void;
    readonly onStay: () => void;
}

export default function LeaveDialog({
    isOpen,
    onLeave,
    onStay,
}: LeaveDialogProperties) {
    const t = useTranslations('common');
    return (
        <ConfirmDialog
            cancelLabel={t('discardChanges.keepEditing')}
            confirmLabel={t('discardChanges.confirm')}
            description={t('navigationBlocker.description')}
            onConfirm={onLeave}
            onOpenChange={(isShown) => {
                if (!isShown) onStay();
            }}
            open={isOpen}
            title={t('discardChanges.title')}
        />
    );
}
