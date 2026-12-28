'use client';

import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { FormDialog } from '~/components/FormDialog';
import { FormSelectField } from '~/components/FormFields';
import { Dialog } from '~/components/ui/dialog';
import { zodResolver } from '~/lib/zodResolver';

export interface AssignOption {
    readonly label: string;
    readonly value: string;
}

export function AssignAccountDialog({
    isOpen,
    isOutdated,
    label,
    onAssign,
    onOpenChange,
    options,
    placeholder,
    submitLabel,
    title,
}: {
    readonly isOpen: boolean;
    readonly isOutdated: boolean;
    readonly label: string;
    readonly onAssign: (chosenId: string) => void;
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly options: readonly AssignOption[];
    readonly placeholder: string;
    readonly submitLabel: string;
    readonly title: string;
}) {
    const isOffered = (id: string) =>
        options.some((option) => option.value === id);
    const chosenId = z.string().refine(isOffered, { error: `${placeholder}.` });
    const chosenSchema = z.object({ chosenId });
    const form = useForm({
        defaultValues: { chosenId: '' },
        resolver: zodResolver(chosenSchema),
    });
    return (
        <Dialog onOpenChange={onOpenChange} open={isOpen}>
            <FormDialog
                form={form}
                onCancel={() => {
                    onOpenChange(false);
                }}
                onSubmit={(values) => {
                    onAssign(values.chosenId);
                    onOpenChange(false);
                }}
                pending={form.formState.isSubmitting}
                submitDisabled={isOutdated}
                submitLabel={submitLabel}
                title={title}
            >
                <FormSelectField
                    control={form.control}
                    keyOf={(value) => value}
                    label={label}
                    name="chosenId"
                    options={options}
                    placeholder={placeholder}
                />
            </FormDialog>
        </Dialog>
    );
}
