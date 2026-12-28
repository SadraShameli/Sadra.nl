'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/button';
import { useLateWindow } from '~/components/useLateWindow';
import { useOnLeave } from '~/components/useOnLeave';
import { useText } from '~/lib/i18n/useText';

import { loadRoutineDialog } from './loadRoutineDialog';

export function AddRoutineButton() {
    const { t } = useText('lifting');
    const [isOpen, setIsOpen] = useState(false);
    useOnLeave(() => setIsOpen(false));
    const { Part: RoutineDialog } = useLateWindow(
        loadRoutineDialog,
        isOpen,
        setIsOpen,
        false,
    );
    return (
        <>
            <Button onClick={() => setIsOpen(true)} type="button">
                <Plus />
                {t('routines.add')}
            </Button>
            {isOpen && RoutineDialog !== null && (
                <RoutineDialog names={{}} onClose={() => setIsOpen(false)} />
            )}
        </>
    );
}
