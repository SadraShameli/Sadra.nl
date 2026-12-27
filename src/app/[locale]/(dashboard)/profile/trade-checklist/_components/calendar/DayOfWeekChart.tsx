'use client';

import { ChartColumn } from 'lucide-react';
import { useMemo } from 'react';

import { OutcomeChart } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/analytics/OutcomeChart';
import { OutcomeMeasure } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/analytics/OutcomeMeasure';
import { ChartSkeleton } from '~/components/ChartSkeleton';
import { useIsPagePending } from '~/components/PendingPage';
import { ChartEmpty } from '~/components/ui/chart/chart-empty';
import { useText } from '~/lib/i18n/useText';
import {
    type CalendarAssessment,
    dayOfWeekStats,
} from '~/lib/trading/analytics';

export function DayOfWeekChart({
    assessments,
}: {
    assessments: CalendarAssessment[];
}) {
    const { format, t } = useText('tradeChecklist');
    const isPending = useIsPagePending();
    const bars = useMemo(
        () =>
            dayOfWeekStats(assessments).map(({ count, dow, winRate }) => ({
                count,
                name: format.weekday(dow),
                value: winRate,
            })),
        [assessments, format],
    );

    if (isPending) return <ChartSkeleton />;

    return bars.some(({ count }) => count > 0) ? (
        <OutcomeChart
            bars={bars}
            className="app-trade-checklist__day-of-week-chart"
            measure={OutcomeMeasure.WinRate}
            nameLabel={t('calendar.weekday')}
        />
    ) : (
        <ChartEmpty
            description={t('calendar.dayOfWeekEmptyDescription')}
            icon={ChartColumn}
            title={t('analytics.noOutcomesYet')}
        />
    );
}
