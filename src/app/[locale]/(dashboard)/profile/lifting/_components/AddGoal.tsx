'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/button';
import { Dialog, DialogTrigger } from '~/components/ui/dialog';
import { useLateWindow } from '~/components/useLateWindow';
import { useOnLeave } from '~/components/useOnLeave';
import { useText } from '~/lib/i18n/useText';

async function loadGoalDialog() {
    const dialog = await import('./GoalDialog');
    return dialog.GoalDialog;
}

export function AddGoal() {
    const { t } = useText('lifting');
    const [isOpen, setIsOpen] = useState(false);
    useOnLeave(() => setIsOpen(false));
    const { Part: GoalDialog } = useLateWindow(
        loadGoalDialog,
        isOpen,
        setIsOpen,
        false,
    );
    return (
        <Dialog onOpenChange={setIsOpen} open={isOpen && GoalDialog !== null}>
            <DialogTrigger asChild>
                <Button type="button">
                    <Plus />
                    {t('goals.add')}
                </Button>
            </DialogTrigger>
            {isOpen && GoalDialog !== null && (
                <GoalDialog onClose={() => setIsOpen(false)} />
            )}
        </Dialog>
    );
}
