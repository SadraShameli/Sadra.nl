import { desc, eq } from 'drizzle-orm';
import { Suspense } from 'react';

import type { StoredAssessment } from '~/lib/trading/storedAssessment';

import {
    pageMetadata,
    readPageName,
} from '~/app/[locale]/(dashboard)/_components/readPageName';
import {
    JournalView,
    PendingJournal,
} from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/JournalView';
import { DashboardPage } from '~/components/dashboard';
import { PageTransition } from '~/components/PageTransition';
import { ContentOwnerMark } from '~/lib/auth/ContentOwnerMark';
import { requireSessionUser } from '~/lib/auth/guards';
import { serverText } from '~/lib/i18n/serverText';
import { loginRedirectForPage } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { shownAssessment, shownPlanName } from '~/lib/trading/planText';
import { readStoredAssessment } from '~/lib/trading/readStoredRecords';
import { db, tradeAssessments, tradingPlans } from '~/server/db';

type TradeJournalProperties = Pick<
    PageProps<'/[locale]/profile/trade-checklist/journal'>,
    'searchParams'
>;

export const generateMetadata = () =>
    pageMetadata(routes.tradeChecklist.journal);

export default async function TradeJournalPage({
    searchParams,
}: TradeJournalProperties) {
    const { t } = await serverText('tradeChecklist');
    return (
        <PageTransition>
            <div className="app-trade-checklist__journal-view">
                <DashboardPage
                    description={t('pages.journal.lead')}
                    title={await readPageName(routes.tradeChecklist.journal)}
                >
                    <Suspense fallback={<PendingJournal />}>
                        <TradeJournalContent searchParams={searchParams} />
                    </Suspense>
                </DashboardPage>
            </div>
        </PageTransition>
    );
}

async function TradeJournalContent({
    searchParams,
}: TradeJournalProperties) {
    const { id: userId } = await requireSessionUser(
        loginRedirectForPage(
            routes.tradeChecklist.journal,
            await searchParams,
        ),
    );

    const text = await serverText('tradeChecklist');
    const [storedPlans, rawRows] = await Promise.all([
        db
            .select({ id: tradingPlans.id, name: tradingPlans.name })
            .from(tradingPlans)
            .where(eq(tradingPlans.userId, userId)),
        db
            .select()
            .from(tradeAssessments)
            .where(eq(tradeAssessments.userId, userId))
            .orderBy(desc(tradeAssessments.createdAt)),
    ]);

    const plans = storedPlans.map(({ id, name }) => ({
        id,
        name: shownPlanName(text, name),
    }));
    const history = withSharedPlans(
        rawRows.map((row) => shownAssessment(text, readStoredAssessment(row))),
    );

    return (
        <>
            <ContentOwnerMark userId={userId} />
            <JournalView history={history} plans={plans} />
        </>
    );
}

function withSharedPlans(
    assessments: readonly StoredAssessment[],
): StoredAssessment[] {
    const plans = new Map<string, StoredAssessment['planSnapshot']>();
    return assessments.map((assessment) => {
        const key = JSON.stringify(assessment.planSnapshot);
        const planSnapshot = plans.get(key) ?? assessment.planSnapshot;
        plans.set(key, planSnapshot);
        return Object.assign(assessment, { planSnapshot });
    });
}
