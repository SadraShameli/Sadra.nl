'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { LedgerLoadNotice } from '~/app/[locale]/(dashboard)/profile/accounting/_components/AccountingLoadNotices';
import { FormDialog } from '~/components/FormDialog';
import { FormControlField } from '~/components/FormFields';
import { currencyCodeSchema } from '~/lib/accounting/core/currency';
import type { LedgerReference } from '~/lib/accounting/core/types';
import { errorText } from '~/lib/i18n/ErrorText';
import { zodResolver } from '~/lib/zodResolver';
import { useTRPC } from '~/trpc/react';

import { CurrencyCombobox } from './CurrencyCombobox';
import { dialogModeOf, useDialogSubmitLabels } from './dialogSubmitLabels';
import { LedgerCombobox } from './LedgerCombobox';
import { toastError } from './toastError';

export interface BankAccountView {
    currency: string;
    id: string;
    ledger: LedgerReference;
}

interface BankAccountFormValues {
    currency: string;
    ledger: LedgerReference | null;
}

const bankAccountFormSchema: z.ZodType<
    BankAccountFormValues,
    BankAccountFormValues
> = z.object({
    currency: z.string().min(1, errorText('accounting.choose.currency')),
    ledger: z
        .custom<LedgerReference | null>()
        .refine((ledger) => ledger !== null, {
            error: errorText('accounting.choose.ledger'),
        }),
});

export function BankAccountFormDialog({
    credentialId,
    ledgerOptions,
    mode,
    onClose,
}: {
    credentialId: string;
    ledgerOptions: LedgerReference[];
    mode: 'new' | BankAccountView;
    onClose: () => void;
}) {
    const t = useTranslations('accounting.rules.banks');
    const api = useTRPC();
    const isEdit = mode !== 'new';
    const submitLabels = useDialogSubmitLabels(dialogModeOf(isEdit));
    const queryClient = useQueryClient();
    const invalidate = () =>
        void queryClient.invalidateQueries(
            api.accounting.bankAccounts.list.queryFilter({
                credentialId,
            }),
        );
    const upsert = useMutation(
        api.accounting.bankAccounts.upsert.mutationOptions({
            onError: toastError,
            onSuccess: () => {
                invalidate();
                onClose();
            },
        }),
    );
    const form = useForm<BankAccountFormValues>({
        defaultValues: {
            currency: isEdit ? mode.currency : '',
            ledger: isEdit ? mode.ledger : null,
        },
        resolver: zodResolver(bankAccountFormSchema),
    });

    const submit = (values: BankAccountFormValues) => {
        const nextCurrency = currencyCodeSchema.safeParse(values.currency);
        if (values.ledger === null || !nextCurrency.success) return;
        upsert.mutate({
            credentialId,
            currency: nextCurrency.data,
            ledger: values.ledger,
            replacesId:
                isEdit && mode.currency !== nextCurrency.data
                    ? mode.id
                    : undefined,
        });
    };

    return (
        <FormDialog
            form={form}
            onCancel={onClose}
            onSubmit={submit}
            pending={upsert.isPending}
            title={t(isEdit ? 'editTitle' : 'newTitle')}
            {...submitLabels}
            {...(!isEdit && { submitLabel: t('newTitle') })}
        >
            <LedgerLoadNotice credentialId={credentialId} />
            <FormControlField
                control={form.control}
                label={t('currency')}
                name="currency"
            >
                {({ describedBy, field, id, isInvalid }) => (
                    <CurrencyCombobox
                        describedBy={describedBy}
                        id={id}
                        isInvalid={isInvalid}
                        onChange={field.onChange}
                        ref={field.ref}
                        value={field.value}
                    />
                )}
            </FormControlField>
            <FormControlField
                control={form.control}
                label={t('ledger')}
                name="ledger"
            >
                {({ describedBy, field, id, isInvalid }) => (
                    <LedgerCombobox
                        describedBy={describedBy}
                        id={id}
                        isInvalid={isInvalid}
                        onChange={field.onChange}
                        options={ledgerOptions}
                        ref={field.ref}
                        value={field.value}
                    />
                )}
            </FormControlField>
        </FormDialog>
    );
}
