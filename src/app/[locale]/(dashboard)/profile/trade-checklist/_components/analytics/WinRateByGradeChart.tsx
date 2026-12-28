'use client';

import { useMemo } from 'react';

import { ChartSkeleton } from '~/components/ChartSkeleton';
import { useIsPagePending } from '~/components/PendingPage';
import { useText } from '~/lib/i18n/useText';
import {
    type AnalyzedAssessment,
    winRateByGrade,
} from '~/lib/trading/analytics';

import { OutcomeChart } from './OutcomeChart';
import { OutcomeMeasure } from './OutcomeMeasure';

export function WinRateByGradeChart({
    assessments,
}: {
    assessments: AnalyzedAssessment[];
}) {
    const { t } = useText('tradeChecklist');
    const isPending = useIsPagePending();
    const bars = useMemo(
        () =>
            winRateByGrade(assessments)
                .filter(({ count }) => count > 0)
                .map(({ count, grade, winRate }) => ({
                    count,
                    name: grade,
                    value: winRate,
                })),
        [assessments],
    );

    if (isPending) return <ChartSkeleton />;

    return (
        <OutcomeChart
            bars={bars}
            className="app-trade-checklist__win-rate-chart"
            measure={OutcomeMeasure.WinRate}
            nameLabel={t('shared.grade')}
        />
    );
}
