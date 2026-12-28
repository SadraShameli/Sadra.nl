'use client';

import { SlidersHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '~/components/ui/dialog';
import { useLateWindow } from '~/components/useLateWindow';
import { useOnLeave } from '~/components/useOnLeave';

import { EvalLadderScope } from './AppliedEvalLadderNotice';

interface EditInputsDialogProperties {
    evalLadderScope?: EvalLadderScope;
}

async function loadCheckedInputs() {
    const form = await import('./CheckedCalculatorInputs');
    return form.CheckedCalculatorInputs;
}

export function EditInputsDialog({
    evalLadderScope = EvalLadderScope.Applied,
}: EditInputsDialogProperties) {
    const t = useTranslations('propTools.inputsSummary');
    const [isOpen, setIsOpen] = useState(false);
    useOnLeave(() => setIsOpen(false));
    const { Part: CheckedInputs } = useLateWindow(
        loadCheckedInputs,
        isOpen,
        setIsOpen,
        false,
    );
    return (
        <Dialog
            onOpenChange={setIsOpen}
            open={isOpen && CheckedInputs !== null}
        >
            <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                    <SlidersHorizontal />
                    {t('edit')}
                </Button>
            </DialogTrigger>
            <DialogContent className="[--dialog-gap:--spacing(5)] sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{t('edit')}</DialogTitle>
                    <DialogDescription>
                        {t('editDescription')}
                    </DialogDescription>
                </DialogHeader>
                {CheckedInputs !== null && (
                    <CheckedInputs evalLadderScope={evalLadderScope} />
                )}
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button">{t('done')}</Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
