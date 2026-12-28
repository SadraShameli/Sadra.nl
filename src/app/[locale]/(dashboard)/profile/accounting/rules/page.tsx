import type { Metadata } from 'next';

import { accountingMetadata } from '~/app/[locale]/(dashboard)/profile/accounting/_components/accountingMetadata';
import { AccountingPageFrame } from '~/app/[locale]/(dashboard)/profile/accounting/_components/AccountingPageFrame';
import { AccountingSection } from '~/app/[locale]/(dashboard)/profile/accounting/_components/AccountingSection';
import { loadActiveAccounting } from '~/app/[locale]/(dashboard)/profile/accounting/_components/loadActiveAccounting';
import { RulesManager } from '~/app/[locale]/(dashboard)/profile/accounting/_components/RulesManager';
import { requireRootUser } from '~/lib/auth/guards';
import { loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { HydrateClient, prefetch, trpc } from '~/trpc/server';

export function generateMetadata(): Promise<Metadata> {
    return accountingMetadata(AccountingSection.Rules);
}

export default function RulesPage() {
    return (
        <AccountingPageFrame
            className="app-accounting__rules"
            pending={<RulesManager />}
            section={AccountingSection.Rules}
        >
            <RulesContent />
        </AccountingPageFrame>
    );
}

async function RulesContent() {
    await requireRootUser(loginRedirectFor(routes.accounting.rules));
    const active = await loadActiveAccounting();
    if (active !== undefined) {
        const credential = { credentialId: active.id };
        await Promise.all([
            prefetch(
                trpc.accounting.bankAccounts.list.queryOptions(credential),
            ),
            prefetch(trpc.accounting.rules.list.queryOptions(credential)),
        ]);
    }
    return (
        <HydrateClient>
            <RulesManager />
        </HydrateClient>
    );
}
