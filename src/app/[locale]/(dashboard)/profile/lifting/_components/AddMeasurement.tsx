'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/button';
import { Dialog, DialogTrigger } from '~/components/ui/dialog';
import { useLateWindow } from '~/components/useLateWindow';
import { useOnLeave } from '~/components/useOnLeave';
import { useText } from '~/lib/i18n/useText';

async function loadMeasurementDialog() {
    const dialog = await import('./MeasurementDialog');
    return dialog.MeasurementDialog;
}

export function AddMeasurement() {
    const { t } = useText('lifting');
    const [isOpen, setIsOpen] = useState(false);
    useOnLeave(() => setIsOpen(false));
    const { Part: MeasurementDialog } = useLateWindow(
        loadMeasurementDialog,
        isOpen,
        setIsOpen,
        false,
    );
    return (
        <Dialog
            onOpenChange={setIsOpen}
            open={isOpen && MeasurementDialog !== null}
        >
            <DialogTrigger asChild>
                <Button type="button">
                    <Plus />
                    {t('body.add')}
                </Button>
            </DialogTrigger>
            {isOpen && MeasurementDialog !== null && (
                <MeasurementDialog onClose={() => setIsOpen(false)} />
            )}
        </Dialog>
    );
}
