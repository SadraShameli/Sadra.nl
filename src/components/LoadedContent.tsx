'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';

export interface LoadedQuery {
    readonly data: unknown;
    readonly isError: boolean;
    refetch(): Promise<unknown>;
}

interface LoadNoticeProperties {
    readonly className?: string | undefined;
    readonly noun: string;
    readonly query: LoadedQuery;
}

export function LoadedContent({
    children,
    noun,
    query,
}: LoadNoticeProperties & { readonly children: ReactNode }) {
    const hasData = query.data !== undefined;
    return (
        <>
            <LoadNotice
                className={hasData ? 'mb-3' : undefined}
                noun={noun}
                query={query}
            />
            {(hasData || !query.isError) && children}
        </>
    );
}

export function LoadErrorNotice({
    className,
    detail,
    isRefresh = false,
    noun,
    onRetry,
}: {
    readonly className?: string | undefined;
    readonly detail?: string | undefined;
    readonly isRefresh?: boolean;
    readonly noun: string;
    readonly onRetry: () => void;
}) {
    const t = useTranslations('common');
    const message = t(
        isRefresh ? 'loadNotice.refreshFailed' : 'loadNotice.loadFailed',
        { noun },
    );
    return (
        <Alert className={className} variant="destructive">
            <TriangleAlert aria-hidden />
            {detail ? (
                <>
                    <AlertTitle className="text-sm leading-snug">
                        {message}
                    </AlertTitle>
                    <AlertDescription className="wrap-anywhere text-ink-muted">
                        {detail}
                    </AlertDescription>
                </>
            ) : (
                <AlertDescription>{message}</AlertDescription>
            )}
            <Button onClick={onRetry} size="sm" type="button" variant="outline">
                {t('actions.tryAgain')}
            </Button>
        </Alert>
    );
}

export function LoadNotice({ className, noun, query }: LoadNoticeProperties) {
    return query.isError ? (
        <LoadErrorNotice
            className={className}
            isRefresh={query.data !== undefined}
            noun={noun}
            onRetry={() => void query.refetch()}
        />
    ) : null;
}
