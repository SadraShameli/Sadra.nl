'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpDown, Filter, Landmark, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { TaxCodeLoadNotice } from '~/app/[locale]/(dashboard)/profile/accounting/_components/AccountingLoadNotices';
import { LoadedContent, LoadNotice } from '~/components/LoadedContent';
import {
    deleteRowAction,
    editRowAction,
    rowActionsColumn,
} from '~/components/RowActionsMenu';
import { RowExplanation } from '~/components/RowExplanation';
import { ToolPanel } from '~/components/ToolPanel';
import { Button } from '~/components/ui/button';
import {
    DataTable,
    DataTableCardPriority,
    type DataTableColumn,
    dataTableExpanderColumn,
    DataTableFilterFunction,
} from '~/components/ui/data-table';
import { DataTableFacetSelect } from '~/components/ui/data-table-facet-select';
import { Dialog } from '~/components/ui/dialog';
import { EmptyState, NoMatchesState } from '~/components/ui/empty-state';
import { useLateWindow } from '~/components/useLateWindow';
import { useOnLeave } from '~/components/useOnLeave';
import type { LedgerReference } from '~/lib/accounting/core/types';
import { CredentialRole } from '~/lib/accounting/credentials/CredentialKind';
import { sentenceOf } from '~/lib/i18n/sentenceOf';
import { useErrorText, useText } from '~/lib/i18n/useText';
import { useTRPC } from '~/trpc/react';
import { usePendingInputs } from '~/trpc/usePendingInputs';

import type { BankAccountView } from './BankAccountFormDialog';
import { useDirectionLabel } from './DirectionBadge';
import { loadRuleFormDialog } from './loadRuleFormDialog';
import { NoConnectionPanel } from './NoConnectionPanel';
import type { RuleView } from './RuleFormDialog';
import { RuleSearchText, useRuleSearchText } from './RuleSearchText';
import { labelledColumn } from './tableColumns';
import { toastError } from './toastError';
import { useActiveCredentials } from './useActiveCredentials';
import { useRefreshRules } from './useRefreshRules';
import { useTaxCodes } from './useTaxCodes';

const PLACEHOLDER_BANK_ACCOUNTS = 3;

async function loadBankAccountFormDialog() {
    const dialog = await import('./BankAccountFormDialog');
    return dialog.BankAccountFormDialog;
}

async function loadRuleOrderDialog() {
    const dialog = await import('./RuleOrderDialog');
    return dialog.RuleOrderDialog;
}

export function RulesManager() {
    const loads = useTranslations('accounting.labels.loads');
    const api = useTRPC();
    const { accounting, connections, isError, isLoading, source } =
        useActiveCredentials();
    const credentialId = accounting?.id ?? '';

    const ledgersQ = useQuery(
        api.accounting.ledgers.list.queryOptions(
            { credentialId },
            { enabled: !!credentialId },
        ),
    );
    const ledgerOptions = useMemo<LedgerReference[]>(
        () =>
            (ledgersQ.data ?? []).map((l) => ({
                id: l.externalId,
                label: `${l.code} ${l.description}`,
            })),
        [ledgersQ.data],
    );

    return (
        <div className="flex flex-col gap-6">
            {isLoading || credentialId ? (
                <>
                    <LoadNotice noun={loads('ledgers')} query={ledgersQ} />
                    <BankAccountsCard
                        credentialId={credentialId}
                        ledgerOptions={ledgerOptions}
                    />
                    <RulesCard
                        credentialId={credentialId}
                        ledgerOptions={ledgerOptions}
                        sourceCredentialId={source?.id}
                    />
                </>
            ) : isError ? (
                <LoadNotice noun={loads('connections')} query={connections} />
            ) : (
                <NoConnectionPanel role={CredentialRole.Accounting} />
            )}
        </div>
    );
}

function BankAccountsCard({
    credentialId,
    ledgerOptions,
}: {
    credentialId: string;
    ledgerOptions: LedgerReference[];
}) {
    const t = useTranslations('accounting.rules.banks');
    const loads = useTranslations('accounting.labels.loads');
    const api = useTRPC();
    const queryClient = useQueryClient();
    const banksQ = useQuery(
        api.accounting.bankAccounts.list.queryOptions(
            { credentialId },
            { enabled: !!credentialId },
        ),
    );
    const removed = usePendingInputs(api.accounting.bankAccounts.delete);
    const { mutate: remove } = useMutation(
        api.accounting.bankAccounts.delete.mutationOptions({
            onError: toastError,
            onSuccess: () =>
                queryClient.invalidateQueries(
                    api.accounting.bankAccounts.list.queryFilter({
                        credentialId,
                    }),
                ),
        }),
    );

    const [form, setForm] = useState<'new' | BankAccountView | null>(null);
    useOnLeave(() => setForm(null));
    const { Part: BankAccountFormDialog } = useLateWindow(
        loadBankAccountFormDialog,
        form,
        setForm,
        null,
    );

    const allAccounts = useMemo(
        () =>
            ((banksQ.data ?? []) as BankAccountView[]).filter(
                (account) => !removed.some(({ id }) => id === account.id),
            ),
        [banksQ.data, removed],
    );

    const columns = useMemo<DataTableColumn<BankAccountView>[]>(
        () => [
            {
                accessorKey: 'currency',
                filterFn: DataTableFilterFunction.Equals,
                header: t('currency'),
                meta: { isRowHeader: true },
            },
            {
                accessorFn: (r) => r.ledger.label,
                cell: ({ row }) => <bdi>{row.original.ledger.label}</bdi>,
                filterFn: DataTableFilterFunction.Equals,
                header: t('ledger'),
                id: 'ledger',
            },
            rowActionsColumn<BankAccountView>({
                actionsOf: (account) => [
                    editRowAction(() => setForm(account)),
                    deleteRowAction({
                        description: t('deleteDescription'),
                        onDelete: () => remove({ id: account.id }),
                        title: t('deleteTitle', { currency: account.currency }),
                    }),
                ],
                labelOf: (account) => t('row', { currency: account.currency }),
            }),
        ],
        [remove, t],
    );

    return (
        <ToolPanel
            actions={
                <Button onClick={() => setForm('new')}>
                    <Plus /> {t('add')}
                </Button>
            }
            description={t('description')}
            title={t('title')}
        >
            <LoadedContent noun={loads('bankAccounts')} query={banksQ}>
                {!banksQ.isPending && allAccounts.length === 0 ? (
                    <EmptyState
                        description={t('emptyDescription')}
                        icon={Landmark}
                        title={t('emptyTitle')}
                    />
                ) : (
                    <DataTable
                        columns={columns}
                        data={allAccounts}
                        emptyState={
                            <NoMatchesState icon={Landmark} noun={t('noun')} />
                        }
                        filterPlaceholder={t('search')}
                        headerActions={(table) => (
                            <>
                                <DataTableFacetSelect
                                    column={table.getColumn('currency')}
                                    placeholder={t('allCurrencies')}
                                />
                                <DataTableFacetSelect
                                    column={table.getColumn('ledger')}
                                    placeholder={t('allLedgers')}
                                />
                            </>
                        )}
                        initialSorting={[{ desc: false, id: 'currency' }]}
                        isLoading={banksQ.isPending}
                        rowId={(r) => r.id}
                        skeletonRows={PLACEHOLDER_BANK_ACCOUNTS}
                    />
                )}
            </LoadedContent>
            <Dialog
                onOpenChange={(isOpen) => {
                    if (!isOpen) setForm(null);
                }}
                open={form !== null}
            >
                {form !== null && BankAccountFormDialog !== null && (
                    <BankAccountFormDialog
                        credentialId={credentialId}
                        ledgerOptions={ledgerOptions}
                        mode={form}
                        onClose={() => setForm(null)}
                    />
                )}
            </Dialog>
        </ToolPanel>
    );
}

function inOrder(
    rules: RuleView[],
    orderedIds: readonly string[] | undefined,
): RuleView[] {
    if (orderedIds === undefined) return rules;
    const places = new Map(orderedIds.map((id, index) => [id, index]));
    const placeOf = ({ id }: RuleView) => places.get(id) ?? places.size;
    return rules.toSorted((a, b) => placeOf(a) - placeOf(b));
}

function RulesCard({
    credentialId,
    ledgerOptions,
    sourceCredentialId,
}: {
    credentialId: string;
    ledgerOptions: LedgerReference[];
    sourceCredentialId?: string | undefined;
}) {
    const { format, t } = useText('accounting.rules.list');
    const loads = useTranslations('accounting.labels.loads');
    const translateError = useErrorText();
    const directionLabel = useDirectionLabel();
    const api = useTRPC();
    const { labelOf } = useTaxCodes(credentialId);
    const searchTextOf = useRuleSearchText();
    const refreshRules = useRefreshRules(credentialId);
    const rulesQ = useQuery(
        api.accounting.rules.list.queryOptions(
            { credentialId },
            { enabled: !!credentialId },
        ),
    );
    const removed = usePendingInputs(api.accounting.rules.delete);
    const { mutate: remove } = useMutation(
        api.accounting.rules.delete.mutationOptions({
            onError: toastError,
            onSuccess: refreshRules,
        }),
    );
    const reordered = usePendingInputs(api.accounting.rules.reorder);
    const { mutate: reorder } = useMutation(
        api.accounting.rules.reorder.mutationOptions({
            onError: toastError,
            onSuccess: refreshRules,
            scope: { id: 'accounting-rule-order' },
        }),
    );
    const [isOrdering, setIsOrdering] = useState(false);
    const [form, setForm] = useState<'new' | null | RuleView>(null);
    useOnLeave(() => {
        setForm(null);
        setIsOrdering(false);
    });
    const { Part: RuleFormDialog } = useLateWindow(
        loadRuleFormDialog,
        form,
        setForm,
        null,
    );
    const { Part: RuleOrderDialog } = useLateWindow(
        loadRuleOrderDialog,
        isOrdering,
        setIsOrdering,
        false,
    );

    const allRules = useMemo(
        () =>
            inOrder(
                ((rulesQ.data ?? []) as RuleView[]).filter(
                    (rule) => !removed.some(({ id }) => id === rule.id),
                ),
                reordered.findLast(
                    (order) => order.credentialId === credentialId,
                )?.orderedIds,
            ),
        [credentialId, removed, reordered, rulesQ.data],
    );
    const placeById = useMemo(
        () => new Map(allRules.map(({ id }, index) => [id, index + 1])),
        [allRules],
    );

    const hasProblems = allRules.some((rule) => rule.patternProblem !== null);
    const columns = useMemo<DataTableColumn<RuleView>[]>(
        () => [
            ...(hasProblems ? [dataTableExpanderColumn<RuleView>()] : []),
            {
                accessorFn: ({ id }) => placeById.get(id),
                header: t('place'),
                id: 'place',
                meta: { cardPriority: DataTableCardPriority.Detail },
            },
            {
                accessorFn: searchTextOf,
                cell: ({ row }) => <RuleSearchText rule={row.original} />,
                header: t('match'),
                id: 'match',
                meta: { isLongText: true, isRowHeader: true },
            },
            {
                accessorKey: 'display',
                cell: ({ row }) => <bdi>{row.original.display}</bdi>,
                header: t('counterpart'),
                meta: { cardPriority: DataTableCardPriority.Main },
            },
            {
                accessorFn: (r) => r.ledger.label,
                cell: ({ row }) => <bdi>{row.original.ledger.label}</bdi>,
                filterFn: DataTableFilterFunction.Equals,
                header: t('ledger'),
                id: 'ledger',
                meta: {
                    cardPriority: DataTableCardPriority.Main,
                    isLongText: false,
                },
            },
            labelledColumn<RuleView>({
                cell: ({ row }) => labelOf(row.original.taxCode),
                codeOf: (row) => row.taxCode,
                collator: format.collator,
                header: t('vat'),
                id: 'taxCode',
                labelOf,
            }),
            labelledColumn<RuleView>({
                cell: ({ row }) => directionLabel(row.original.direction),
                codeOf: (row) => row.direction,
                collator: format.collator,
                header: t('directionColumn'),
                id: 'direction',
                labelOf: directionLabel,
            }),
            rowActionsColumn<RuleView>({
                actionsOf: (rule) => [
                    editRowAction(() => setForm(rule)),
                    deleteRowAction({
                        description: t('deleteDescription'),
                        onDelete: () => remove({ id: rule.id }),
                        title: t('deleteTitle', {
                            match: searchTextOf(rule),
                        }),
                    }),
                ],
                labelOf: searchTextOf,
            }),
        ],
        [
            directionLabel,
            format,
            hasProblems,
            labelOf,
            placeById,
            remove,
            searchTextOf,
            t,
        ],
    );

    return (
        <ToolPanel
            actions={
                <>
                    {allRules.length > 1 && (
                        <Button
                            onClick={() => setIsOrdering(true)}
                            variant="outline"
                        >
                            <ArrowUpDown /> {t('changeOrder')}
                        </Button>
                    )}
                    <Button onClick={() => setForm('new')}>
                        <Plus /> {t('add')}
                    </Button>
                </>
            }
            description={t('description')}
            title={t('title')}
        >
            <TaxCodeLoadNotice credentialId={credentialId} />
            <LoadedContent noun={loads('rules')} query={rulesQ}>
                {!rulesQ.isPending && allRules.length === 0 ? (
                    <EmptyState
                        description={t('emptyDescription')}
                        icon={Filter}
                        title={t('emptyTitle')}
                    />
                ) : (
                    <DataTable
                        columns={columns}
                        data={allRules}
                        emptyState={
                            <NoMatchesState icon={Filter} noun={t('noun')} />
                        }
                        filterPlaceholder={t('search')}
                        headerActions={(table) => (
                            <>
                                <DataTableFacetSelect
                                    column={table.getColumn('direction')}
                                    format={directionLabel}
                                    placeholder={t('allDirections')}
                                />
                                <DataTableFacetSelect
                                    column={table.getColumn('ledger')}
                                    placeholder={t('allLedgers')}
                                />
                                <DataTableFacetSelect
                                    column={table.getColumn('taxCode')}
                                    format={labelOf}
                                    placeholder={t('allVatCodes')}
                                />
                            </>
                        )}
                        initialSorting={[{ desc: false, id: 'place' }]}
                        isLoading={rulesQ.isPending}
                        rowId={(r) => r.id}
                        getRowCanExpand={({ original }) =>
                            original.patternProblem !== null
                        }
                        renderExpanded={({ original: { patternProblem } }) =>
                            patternProblem === null ? null : (
                                <RowExplanation
                                    title={t('needsFix')}
                                    reasons={[
                                        sentenceOf(
                                            translateError(patternProblem),
                                        ),
                                    ]}
                                />
                            )
                        }
                    />
                )}
            </LoadedContent>
            <Dialog
                onOpenChange={(isOpen) => {
                    if (!isOpen) setForm(null);
                }}
                open={form !== null}
            >
                {form !== null && RuleFormDialog !== null && (
                    <RuleFormDialog
                        credentialId={credentialId}
                        ledgerOptions={ledgerOptions}
                        mode={form}
                        onClose={() => setForm(null)}
                        sourceCredentialId={sourceCredentialId}
                    />
                )}
            </Dialog>
            <Dialog onOpenChange={setIsOrdering} open={isOrdering}>
                {isOrdering && RuleOrderDialog !== null && (
                    <RuleOrderDialog
                        onClose={() => setIsOrdering(false)}
                        onSave={(orderedIds) =>
                            reorder({ credentialId, orderedIds })
                        }
                        rules={allRules}
                    />
                )}
            </Dialog>
        </ToolPanel>
    );
}
