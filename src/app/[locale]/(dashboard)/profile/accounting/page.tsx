import type { Metadata } from 'next';

import { accountingMetadata } from '~/app/[locale]/(dashboard)/profile/accounting/_components/accountingMetadata';
import { AccountingPageFrame } from '~/app/[locale]/(dashboard)/profile/accounting/_components/AccountingPageFrame';
import { AccountingSection } from '~/app/[locale]/(dashboard)/profile/accounting/_components/AccountingSection';
import { loadActiveAccounting } from '~/app/[locale]/(dashboard)/profile/accounting/_components/loadActiveAccounting';
import { RECENT_RUN_LIST } from '~/app/[locale]/(dashboard)/profile/accounting/_components/runListInput';
import { requireRootUser } from '~/lib/auth/guards';
import { loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { HydrateClient, prefetch, trpc } from '~/trpc/server';

import { AccountingDashboard } from './_components/AccountingDashboard';

export default function AccountingPage() {
    return (
        <AccountingPageFrame
            className="app-accounting__dashboard"
            pending={<AccountingDashboard />}
            section={AccountingSection.Dashboard}
        >
            <AccountingDashboardContent />
        </AccountingPageFrame>
    );
}

export function generateMetadata(): Promise<Metadata> {
    return accountingMetadata(AccountingSection.Dashboard);
}

async function prefetchUnreadImports(): Promise<void> {
    const active = await loadActiveAccounting();
    if (active === undefined) return;
    await prefetch(
        trpc.accounting.runs.unread.queryOptions({ credentialId: active.id }),
    );
}

async function AccountingDashboardContent() {
    await requireRootUser(loginRedirectFor(routes.accounting.index));
    await Promise.all([
        prefetchUnreadImports(),
        prefetch(trpc.accounting.runs.list.queryOptions(RECENT_RUN_LIST)),
    ]);
    return (
        <HydrateClient>
            <AccountingDashboard />
        </HydrateClient>
    );
}
