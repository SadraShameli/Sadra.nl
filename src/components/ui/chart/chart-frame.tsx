import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { CHART_SIZE_CLASS, ChartSize } from '~/components/ChartSkeleton';
import { LoadingStatus } from '~/components/LoadingStatus';
import { cn } from '~/lib/utilities';

export const CHART_FRAME_CLASS =
    'flex w-full min-w-0 flex-col gap-2 text-xs text-ink-muted';

export function ChartHeader({
    children,
    yAxisLabel,
}: {
    readonly children?: ReactNode;
    readonly yAxisLabel?: string | undefined;
}) {
    return children || yAxisLabel !== undefined ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            {children}
            {yAxisLabel !== undefined && (
                <span className="ml-auto text-right">{yAxisLabel}</span>
            )}
        </div>
    ) : null;
}

export function ChartPlaceholderFrame({
    children,
    size = ChartSize.Standard,
    xAxisLabel,
    yAxisLabel,
}: {
    readonly children: ReactNode;
    readonly size?: ChartSize;
    readonly xAxisLabel?: string;
    readonly yAxisLabel?: string;
}) {
    const t = useTranslations('common.status');
    return (
        <div
            aria-busy="true"
            className={cn(CHART_FRAME_CLASS, CHART_SIZE_CLASS[size])}
            data-slot="chart"
        >
            <LoadingStatus>{t('loading')}</LoadingStatus>
            <ChartHeader yAxisLabel={yAxisLabel} />
            {children}
            <ChartXAxisLabel>{xAxisLabel}</ChartXAxisLabel>
        </div>
    );
}

export function ChartXAxisLabel({
    children,
}: {
    readonly children?: string | undefined;
}) {
    return children === undefined ? null : (
        <span className="text-center" data-slot="chart-x-label">
            {children}
        </span>
    );
}
