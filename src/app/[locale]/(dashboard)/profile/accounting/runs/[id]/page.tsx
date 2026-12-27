import type { Metadata } from 'next';

import { cache, Suspense } from 'react';

import { accountingRunMetadata } from '~/app/[locale]/(dashboard)/profile/accounting/_components/accountingMetadata';
import { RunDetail } from '~/app/[locale]/(dashboard)/profile/accounting/_components/RunDetail';
import { PageTransition } from '~/components/PageTransition';
import { PendingPage } from '~/components/PendingPage';
import { requireRootUser } from '~/lib/auth/guards';
import { loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { loadOrNotFound, routeIdOrNotFound } from '~/trpc/loadOrNotFound';
import { HydrateClient, load, prefetch, trpc } from '~/trpc/server';

const loadRun = cache((id: string) =>
    loadOrNotFound(() =>
        load(
            trpc.accounting.runs.get.queryOptions({
                id: routeIdOrNotFound(id),
            }),
        ),
    ),
);

export default function AccountingRunDetailPage({
    params,
}: PageProps<'/[locale]/profile/accounting/runs/[id]'>) {
    return (
        <PageTransition>
            <div className="app-accounting__run-detail">
                <Suspense
                    fallback={
                        <PendingPage>
                            <RunDetail initial={undefined} />
                        </PendingPage>
                    }
                >
                    <AccountingRunDetailContent params={params} />
                </Suspense>
            </div>
        </PageTransition>
    );
}

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/profile/accounting/runs/[id]'>): Promise<Metadata> {
    const { id } = await params;
    await requireRootUser(loginRedirectFor(routes.accounting.run(id)));
    const { createdAt } = await loadRun(id);
    return accountingRunMetadata(createdAt);
}

async function AccountingRunDetailContent({
    params,
}: Pick<PageProps<'/[locale]/profile/accounting/runs/[id]'>, 'params'>) {
    const { id } = await params;
    await requireRootUser(loginRedirectFor(routes.accounting.run(id)));
    const [run] = await Promise.all([
        loadRun(id),
        prefetch(trpc.accounting.credentials.list.queryOptions()),
    ]);
    return (
        <HydrateClient>
            <RunDetail initial={run} />
        </HydrateClient>
    );
}
