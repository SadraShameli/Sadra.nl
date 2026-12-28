'use client';

import {
    matchQuery,
    type QueryKey,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';

import { currentPathname } from '~/lib/i18n/currentPathname';
import { useText } from '~/lib/i18n/useText';
import { useTRPC } from '~/trpc/react';

import { usePendingIds } from './usePendingIds';
import { PropChange, useRefreshAfter } from './useRefreshAfter';

export interface LifecycleAccount extends ArchivableAccount {
    readonly label: string;
}

interface AccountArchiving extends ArchivedAccounts {
    readonly toggle: (account: ArchivableAccount) => void;
}

interface AccountRemoval {
    readonly remove: (accountId: string) => void;
    readonly removedIds: ReadonlySet<string>;
}

interface ArchivableAccount {
    readonly archivedAt: Date | null;
    readonly id: string;
}

interface ArchivedAccounts {
    readonly isArchived: (account: ArchivableAccount) => boolean;
    readonly isPendingFor: (accountId: string) => boolean;
}

export function useAccountArchiving(
    accounts: readonly LifecycleAccount[],
): AccountArchiving {
    const { t } = useText('propAccountDetail');
    const api = useTRPC();
    const refreshAfter = useRefreshAfter();
    const archive = useMutation(
        api.propAccounts.account.archive.mutationOptions({
            onError: reportError,
            onSuccess: (_archived, { id }) => {
                toast.success(
                    t('accounts.toast.archived', {
                        account: labelOf(accounts, id),
                    }),
                );
                return refreshAfter(PropChange.AccountState);
            },
        }),
    );
    const unarchive = useMutation(
        api.propAccounts.account.unarchive.mutationOptions({
            onError: reportError,
            onSuccess: (_restored, { id }) => {
                toast.success(
                    t('accounts.toast.restored', {
                        account: labelOf(accounts, id),
                    }),
                );
                return refreshAfter(PropChange.AccountState);
            },
        }),
    );
    return {
        ...useArchivedAccounts(),
        toggle: ({ archivedAt, id }) => {
            if (archivedAt === null) archive.mutate({ id });
            else unarchive.mutate({ id });
        },
    };
}

export function useAccountRemoval(
    accounts: readonly LifecycleAccount[],
    onDeleted?: () => void,
): AccountRemoval {
    const { t } = useText('propAccountDetail');
    const api = useTRPC();
    const queryClient = useQueryClient();
    const removal = useMutation(
        api.propAccounts.account.remove.mutationOptions({
            onError: reportError,
            onMutate: currentPathname,
            onSuccess: async (_result, { id }, pressedOn) => {
                toast.success(
                    t('accounts.toast.deleted', {
                        account: labelOf(accounts, id),
                    }),
                );
                if (pressedOn === currentPathname()) onDeleted?.();
                const { account, dpAdvice, event, snapshot } = api.propAccounts;
                const ofDeletedAccount: readonly QueryKey[] = [
                    account.get.queryKey({ id }),
                    dpAdvice.listForAccount.queryKey({ id }),
                    event.listForAccount.queryKey({ id }),
                    snapshot.listForAccount.queryKey({ id }),
                ];
                await Promise.all(
                    ofDeletedAccount.map((queryKey) =>
                        queryClient.cancelQueries({ queryKey }),
                    ),
                );
                await queryClient.invalidateQueries(
                    api.propAccounts.pathFilter({
                        predicate: (query) =>
                            !ofDeletedAccount.some((queryKey) =>
                                matchQuery({ queryKey }, query),
                            ),
                    }),
                );
            },
        }),
    );
    return {
        remove: (id) => {
            removal.mutate({ id });
        },
        removedIds: usePendingIds(api.propAccounts.account.remove),
    };
}

export function useArchivedAccounts(): ArchivedAccounts {
    const api = useTRPC();
    const archivedIds = usePendingIds(api.propAccounts.account.archive);
    const restoredIds = usePendingIds(api.propAccounts.account.unarchive);
    return {
        isArchived: ({ archivedAt, id }) =>
            archivedIds.has(id) ||
            (archivedAt !== null && !restoredIds.has(id)),
        isPendingFor: (accountId) =>
            archivedIds.has(accountId) || restoredIds.has(accountId),
    };
}

function labelOf(accounts: readonly LifecycleAccount[], id: string): string {
    return accounts.find((account) => account.id === id)?.label ?? '';
}

function reportError(error: { readonly message: string }): void {
    toast.error(error.message);
}
