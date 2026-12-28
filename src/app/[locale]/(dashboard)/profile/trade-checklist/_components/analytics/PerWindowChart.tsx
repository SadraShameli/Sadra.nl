'use client';

import { ChartColumn } from 'lucide-react';
import { useMemo } from 'react';

import { ChartSkeleton } from '~/components/ChartSkeleton';
import { useIsPagePending } from '~/components/PendingPage';
import { ChartEmpty } from '~/components/ui/chart/chart-empty';
import { useText } from '~/lib/i18n/useText';
import {
    type AnalyzedAssessment,
    perWindowStats,
} from '~/lib/trading/analytics';

import { OutcomeChart } from './OutcomeChart';
import { OutcomeMeasure } from './OutcomeMeasure';

export function PerWindowChart({
    assessments,
}: {
    assessments: AnalyzedAssessment[];
}) {
    const { t } = useText('tradeChecklist');
    const isPending = useIsPagePending();
    const bars = useMemo(
        () =>
            perWindowStats(assessments)
                .filter(({ count }) => count > 0)
                .map(({ count, label, winRate }) => ({
                    count,
                    name: label,
                    value: winRate,
                })),
        [assessments],
    );

    if (isPending) return <ChartSkeleton />;

    return bars.length === 0 ? (
        <ChartEmpty
            description={t('analytics.windowsEmptyDescription')}
            icon={ChartColumn}
            title={t('analytics.windowsEmptyTitle')}
        />
    ) : (
        <OutcomeChart
            bars={bars}
            className="app-trade-checklist__per-window-chart"
            measure={OutcomeMeasure.WinRate}
            nameLabel={t('journal.window')}
        />
    );
}
