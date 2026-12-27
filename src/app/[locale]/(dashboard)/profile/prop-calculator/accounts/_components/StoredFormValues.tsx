'use client';

import { useTranslations } from 'next-intl';
import { createContext, type ReactNode, use } from 'react';

import { PendingText } from '~/app/[locale]/(dashboard)/profile/prop-calculator/accounts/_components/PendingText';
import { LoadingStatus } from '~/components/LoadingStatus';
import { SelectValue } from '~/components/ui/select';
import { SkeletonText } from '~/components/ui/skeleton';

const AreStoredValuesPending = createContext(false);

export function StoredFormValues({
    children,
    isPending,
}: {
    readonly children: ReactNode;
    readonly isPending: boolean;
}) {
    const t = useTranslations('common.status');
    return (
        <AreStoredValuesPending value={isPending}>
            <LoadingStatus isWaiting={isPending}>{t('loading')}</LoadingStatus>
            {children}
        </AreStoredValuesPending>
    );
}

export function StoredSelectValue({
    children,
    placeholder,
}: {
    readonly children: ReactNode;
    readonly placeholder?: string;
}) {
    return useAreStoredValuesPending() ? (
        <span className="min-w-0">
            {typeof children === 'string' && children !== '' ? (
                <PendingText characters={children.length} />
            ) : (
                <SkeletonText className="w-32" />
            )}
        </span>
    ) : (
        <SelectValue placeholder={placeholder}>{children}</SelectValue>
    );
}

export function useAreStoredValuesPending(): boolean {
    return use(AreStoredValuesPending);
}
