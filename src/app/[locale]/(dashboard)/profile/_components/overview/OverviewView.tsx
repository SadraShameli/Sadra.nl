'use client';

import { lazy, Suspense, useMemo, useState } from 'react';

import { DashboardGrid, DashboardPage } from '~/components/dashboard';
import { latePart } from '~/components/latePart';
import { PanelErrorBoundary } from '~/components/PanelErrorBoundary';
import { PendingPage } from '~/components/PendingPage';
import { ScopedMessages } from '~/components/ScopedMessages';
import { ToolbarSelect } from '~/components/ui/toolbar-select';
import {
    OverviewPeriod,
    type ProfileOverview,
    summarizePeriod,
} from '~/lib/dashboard';
import { useText } from '~/lib/i18n/useText';
import { parseEnum } from '~/lib/utilities';

import { BusinessFrame, PendingBusinessCharts } from './BusinessFrame';
import { LatestTradesPanel } from './LatestTradesPanel';
import { LiftingPanel } from './LiftingPanel';
import { NeedsYouPanel } from './NeedsYouPanel';
import { OverviewMeasure } from './OverviewMeasure';
import { OverviewStats } from './OverviewStats';
import { PeriodChartPanel } from './PeriodChartPanel';
import { ResultCalendarPanel } from './ResultCalendarPanel';
import { useCurrentMinute } from './useCurrentMinute';

const BusinessOverview = lazy(
    latePart(
        async () =>
            (
                await import('~/app/[locale]/(dashboard)/profile/accounting/visualizations/_components/BusinessOverview')
            ).BusinessOverview,
    ),
);

const PERIODS = Object.values(OverviewPeriod);

const NO_DAY_YET = new Date(0);

export function OverviewView({
    canViewAccounting = false,
    overview,
}: {
    readonly canViewAccounting?: boolean;
    readonly overview: ProfileOverview;
}) {
    const { format, t } = useText('profile.overview');
    const now = useCurrentMinute();
    const [period, setPeriod] = useState(OverviewPeriod.Days28);
    const summary = useMemo(
        () => summarizePeriod(overview, period, now ?? NO_DAY_YET),
        [now, overview, period],
    );
    const isLoading = now === null;
    const hasTrades = overview.assessments.length > 0;
    const hasWorkouts = overview.workouts.length > 0;
    const hasAccounts =
        overview.propAccounts.active > 0 || overview.payouts.length > 0;
    const hasFigures = hasTrades || hasWorkouts || hasAccounts;
    const measures = [
        ...(hasTrades
            ? [OverviewMeasure.Result, OverviewMeasure.PlanFollowed]
            : []),
        ...(hasWorkouts ? [OverviewMeasure.Workouts] : []),
    ];
    return (
        <DashboardPage
            actions={
                (hasFigures || canViewAccounting) && (
                    <ToolbarSelect
                        label={t('period')}
                        onValueChange={(value) =>
                            setPeriod(
                                parseEnum(OverviewPeriod, value) ?? period,
                            )
                        }
                        options={PERIODS.map((value) => ({
                            label: t(`periods.${value}`),
                            value,
                        }))}
                        value={period}
                    />
                )
            }
            description={
                canViewAccounting
                    ? null
                    : hasFigures
                      ? isLoading
                          ? null
                          : t('lead', { date: format.weekdayDateTitle(now) })
                      : t('welcome')
            }
            title={t('title')}
        >
            <div className="flex flex-col gap-6">
                {hasFigures && (
                    <OverviewStats
                        hasAccounts={hasAccounts}
                        hasTrades={hasTrades}
                        hasWorkouts={hasWorkouts}
                        isLoading={isLoading}
                        overview={overview}
                        summary={summary}
                    />
                )}
                {canViewAccounting && (
                    <PanelErrorBoundary section={t('business.title')}>
                        {now === null ? (
                            <BusinessFrame>
                                <PendingBusinessCharts />
                            </BusinessFrame>
                        ) : (
                            <Suspense
                                fallback={
                                    <BusinessFrame>
                                        <PendingBusinessCharts />
                                    </BusinessFrame>
                                }
                            >
                                <ScopedMessages namespaces={['accounting']}>
                                    <BusinessOverview
                                        now={now}
                                        period={period}
                                    />
                                </ScopedMessages>
                            </Suspense>
                        )}
                    </PanelErrorBoundary>
                )}
                {measures.length > 0 && (
                    <PeriodChartPanel
                        isLoading={isLoading}
                        measures={measures}
                        summary={summary}
                    />
                )}
                <DashboardGrid>
                    <NeedsYouPanel
                        entries={overview.attention}
                        isPlanToReview={overview.isPlanToReview}
                        now={now}
                        prep={overview.prep}
                    />
                    <LiftingPanel
                        now={now}
                        program={overview.program}
                        record={overview.record}
                        unitWeight={overview.unitWeight}
                        workouts={overview.workouts}
                    />
                </DashboardGrid>
                {hasTrades && (
                    <ResultCalendarPanel
                        assessments={overview.assessments}
                        now={now}
                    />
                )}
                <LatestTradesPanel
                    assessments={overview.assessments}
                    now={now}
                />
            </div>
        </DashboardPage>
    );
}

export function PendingOverview() {
    const { t } = useText('profile.overview');
    return (
        <PendingPage>
            <DashboardPage title={t('title')} description={null}>
                {null}
            </DashboardPage>
        </PendingPage>
    );
}
