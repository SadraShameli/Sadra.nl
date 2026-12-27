'use client';

import {
    dehydrate,
    hydrate,
    IsRestoringProvider,
    QueryClient,
    QueryClientProvider,
    useQueryClient,
} from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';

import { PagePending, useIsPagePending } from '~/components/pagePending';

export { useIsPagePending } from '~/components/pagePending';

export function PendingPage({ children }: { readonly children: ReactNode }) {
    return useIsPagePending() ? children : <HeldPage>{children}</HeldPage>;
}

function HeldPage({ children }: { readonly children: ReactNode }) {
    const t = useTranslations('common.status');
    const shared = useQueryClient();
    const [held] = useState(() => {
        const client = new QueryClient({
            defaultOptions: shared.getDefaultOptions(),
        });
        if (typeof window !== 'undefined') hydrate(client, dehydrate(shared));
        return client;
    });
    return (
        <QueryClientProvider client={held}>
            <IsRestoringProvider value>
                <PagePending value>
                    <span className="sr-only" role="status">
                        {t('loading')}
                    </span>
                    <div
                        aria-busy="true"
                        className="contents"
                        data-slot="pending-page"
                        inert
                    >
                        {children}
                    </div>
                </PagePending>
            </IsRestoringProvider>
        </QueryClientProvider>
    );
}
