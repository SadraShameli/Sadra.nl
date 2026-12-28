'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/button';
import { useLateWindow } from '~/components/useLateWindow';
import { useOnLeave } from '~/components/useOnLeave';
import { useText } from '~/lib/i18n/useText';

import { loadExerciseDialog } from './loadExerciseDialog';

export function AddExerciseButton() {
    const { t } = useText('lifting');
    const [isOpen, setIsOpen] = useState(false);
    useOnLeave(() => setIsOpen(false));
    const { Part: ExerciseDialog } = useLateWindow(
        loadExerciseDialog,
        isOpen,
        setIsOpen,
        false,
    );
    return (
        <>
            <Button onClick={() => setIsOpen(true)} type="button">
                <Plus />
                {t('exercises.add')}
            </Button>
            {isOpen && ExerciseDialog !== null && (
                <ExerciseDialog onClose={() => setIsOpen(false)} />
            )}
        </>
    );
}
