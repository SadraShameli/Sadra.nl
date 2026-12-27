import { desc, eq } from 'drizzle-orm';
import { Suspense } from 'react';

import type { CalendarAssessment } from '~/lib/trading/analytics';

import {
    pageMetadata,
    readPageName,
} from '~/app/[locale]/(dashboard)/_components/readPageName';
import {
    CalendarView,
    PendingCalendar,
} from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/CalendarView';
import { DashboardPage } from '~/components/dashboard';
import { PageTransition } from '~/components/PageTransition';
import { ContentOwnerMark } from '~/lib/auth/ContentOwnerMark';
import { requireSessionUser } from '~/lib/auth/guards';
import { serverText } from '~/lib/i18n/serverText';
import { loginRedirectForPage } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { dateKey } from '~/lib/trading/analytics';
import { db, tradeAssessments } from '~/server/db';

export const generateMetadata = () =>
    pageMetadata(routes.tradeChecklist.calendar);

export default async function TradeCalendarPage({
    searchParams,
}: PageProps<'/[locale]/profile/trade-checklist/calendar'>) {
    const { t } = await serverText('tradeChecklist');
    return (
        <PageTransition>
            <div className="app-trade-checklist__calendar-view">
                <DashboardPage
                    description={t('pages.calendar.lead')}
                    title={await readPageName(routes.tradeChecklist.calendar)}
                >
                    <Suspense fallback={<PendingCalendar />}>
                        <TradeCalendarContent searchParams={searchParams} />
                    </Suspense>
                </DashboardPage>
            </div>
        </PageTransition>
    );
}

function isValidMonth(s: string): boolean {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

async function TradeCalendarContent({
    searchParams,
}: Pick<
    PageProps<'/[locale]/profile/trade-checklist/calendar'>,
    'searchParams'
>) {
    const query = await searchParams;
    const { id: userId } = await requireSessionUser(
        loginRedirectForPage(routes.tradeChecklist.calendar, query),
    );

    const { month: requestedMonth } = query;
    const today = dateKey(new Date());
    const month =
        typeof requestedMonth === 'string' && isValidMonth(requestedMonth)
            ? requestedMonth
            : today.slice(0, 7);

    const assessments: CalendarAssessment[] = await db
        .select({
            createdAt: tradeAssessments.createdAt,
            grade: tradeAssessments.grade,
            outcome: tradeAssessments.outcome,
            outcomeR: tradeAssessments.outcomeR,
        })
        .from(tradeAssessments)
        .where(eq(tradeAssessments.userId, userId))
        .orderBy(desc(tradeAssessments.createdAt));

    return (
        <>
            <ContentOwnerMark userId={userId} />
            <CalendarView
                assessments={assessments}
                month={month}
                today={today}
            />
        </>
    );
}
