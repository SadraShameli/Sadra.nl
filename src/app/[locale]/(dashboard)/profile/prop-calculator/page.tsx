import type { Metadata } from 'next';

import { readPageName } from '~/app/[locale]/(dashboard)/_components/readPageName';
import { ACCOUNT_LIST_INPUT } from '~/app/[locale]/(dashboard)/profile/prop-calculator/accounts/_components/accountListFilters';
import {
    EVENT_LIST_INPUT,
    LEDGER_LIST_INPUT,
} from '~/app/[locale]/(dashboard)/profile/prop-calculator/accounts/_components/overview/portfolioListInputs';
import { PageHeader } from '~/components/PageHeader';
import { PageTransition } from '~/components/PageTransition';
import { ScopedMessages } from '~/components/ScopedMessages';
import { serverText } from '~/lib/i18n/serverText';
import { routes } from '~/lib/site/routes';
import { prefetch, trpc } from '~/trpc/server';

import { HubBody } from './_components/hub/HubBody';
import { buildHubMetadata } from './_components/pageMetadata';
import { SignedInData } from './_components/SignedInData';

export function generateMetadata(): Promise<Metadata> {
    return buildHubMetadata();
}

export default async function PropertyCalculatorPage() {
    const { t } = await serverText('propToolPages.hub');
    return (
        <ScopedMessages
            namespaces={[
                'propAccountDetail',
                'propAccounts',
                'propEngine',
                'propOverview',
                'propToolPages',
                'propTools',
            ]}
        >
            <PageTransition>
                <div className="app-prop-calculator">
                    <PageHeader
                        lead={t('lead')}
                        title={await readPageName(routes.propCalculator.index)}
                    />
                    <HubBody />
                    <SignedInData load={loadHubAccounts} />
                </div>
            </PageTransition>
        </ScopedMessages>
    );
}

function loadHubAccounts() {
    const accounts = trpc.propAccounts;
    return Promise.all([
        prefetch(accounts.account.list.queryOptions(ACCOUNT_LIST_INPUT)),
        prefetch(accounts.bankroll.list.queryOptions()),
        prefetch(accounts.copyGroup.list.queryOptions()),
        prefetch(accounts.decision.list.queryOptions(LEDGER_LIST_INPUT)),
        prefetch(accounts.event.list.queryOptions(EVENT_LIST_INPUT)),
        prefetch(accounts.fee.list.queryOptions(LEDGER_LIST_INPUT)),
        prefetch(accounts.firmStatement.list.queryOptions()),
        prefetch(accounts.payout.list.queryOptions(LEDGER_LIST_INPUT)),
        prefetch(accounts.round.list.queryOptions()),
        prefetch(accounts.rulebook.get.queryOptions()),
        prefetch(accounts.snapshot.latestTwoForAll.queryOptions()),
    ]);
}
