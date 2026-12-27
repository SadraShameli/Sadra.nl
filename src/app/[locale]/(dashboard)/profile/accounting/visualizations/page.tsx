import type { Metadata } from 'next';

import { Suspense } from 'react';

import { accountingMetadata } from '~/app/[locale]/(dashboard)/profile/accounting/_components/accountingMetadata';
import { AccountingPageFrame } from '~/app/[locale]/(dashboard)/profile/accounting/_components/AccountingPageFrame';
import { AccountingSection } from '~/app/[locale]/(dashboard)/profile/accounting/_components/AccountingSection';
import { PendingPage } from '~/components/PendingPage';
import { requireRootUser } from '~/lib/auth/guards';
import { loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { HydrateClient, prefetch, trpc } from '~/trpc/server';

import {
    AccountingVisualizations,
    PendingVisualizations,
} from './_components/AccountingVisualizations';
import { RefreshAccountingButton } from './_components/RefreshAccountingButton';

const SECTION = AccountingSection.Visualizations;

export default function AccountingVisualizationsPage() {
    return (
        <AccountingPageFrame
            actions={
                <Suspense
                    fallback={
                        <PendingPage>
                            <RefreshAccountingButton />
                        </PendingPage>
                    }
                >
                    <RefreshContent />
                </Suspense>
            }
            className="app-accounting__visualizations"
            pending={<PendingVisualizations />}
            section={SECTION}
        >
            <VisualizationsContent />
        </AccountingPageFrame>
    );
}

export function generateMetadata(): Promise<Metadata> {
    return accountingMetadata(SECTION);
}

async function loadCredentials(): Promise<void> {
    await requireRootUser(loginRedirectFor(routes.accounting.visualizations));
    await prefetch(trpc.accounting.credentials.list.queryOptions());
}

async function RefreshContent() {
    await loadCredentials();
    return (
        <HydrateClient>
            <RefreshAccountingButton />
        </HydrateClient>
    );
}

async function VisualizationsContent() {
    await loadCredentials();
    return (
        <HydrateClient>
            <AccountingVisualizations />
        </HydrateClient>
    );
}
