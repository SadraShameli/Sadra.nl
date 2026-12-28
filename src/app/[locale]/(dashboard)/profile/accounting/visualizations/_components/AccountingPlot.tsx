'use client';

import { ComposedChart } from 'recharts';

import type { ChartSize } from '~/components/ChartSkeleton';
import { type ChartConfig, ChartContainer } from '~/components/ui/chart';
import {
    CHART_MARGIN,
    ChartPeriodAxis,
    ChartValueAxis,
} from '~/components/ui/chart/chart-axes';
import {
    ChartBar,
    ChartLine,
    isDotted,
} from '~/components/ui/chart/chart-series';
import { ChartTooltip } from '~/components/ui/chart/chart-tooltip';
import {
    euroTicks,
    percentTicks,
    type TickText,
} from '~/components/ui/chart/tick-text';
import type { ValueScale } from '~/components/ui/chart/value-scale';
import type { AccountingChartPeriod } from '~/lib/accounting/visualization';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { useText } from '~/lib/i18n/useText';

import { type MetricKey, MetricStyle } from './MetricKey';
import { formatMetric, MetricUnit } from './MetricValue';

export type ChartRow = AccountingChartPeriod &
    Partial<Record<`${MetricKey}`, null | number>>;

const BAR_GAP = 4;
const NARROW_BAR_GAP = 1;
const PERIOD_LABEL: keyof AccountingChartPeriod = 'label';

export function AccountingPlot({
    config,
    descriptionId,
    isWide,
    rows,
    scale,
    series,
    size,
    style,
    unit,
}: {
    readonly config: ChartConfig;
    readonly descriptionId: string;
    readonly isWide: boolean;
    readonly rows: ChartRow[];
    readonly scale: ValueScale;
    readonly series: readonly {
        readonly key: MetricKey;
        readonly style: MetricStyle;
    }[];
    readonly size: ChartSize;
    readonly style: MetricStyle;
    readonly unit: MetricUnit;
}) {
    const { format } = useText('accounting.visualizations.chart');
    return (
        <ChartContainer
            aria-describedby={descriptionId}
            config={config}
            data-chart-type={style}
            hasLegend={false}
            size={size}
        >
            <ComposedChart
                barGap={isWide ? BAR_GAP : NARROW_BAR_GAP}
                data={rows}
                key={series.map(({ key }) => key).join('-')}
                margin={CHART_MARGIN}
            >
                <ChartValueAxis
                    scale={scale}
                    text={tickTextOf(format, unit, scale)}
                />
                <ChartPeriodAxis
                    dataKey={PERIOD_LABEL}
                    names={rows.map(({ label }) => label)}
                />
                <ChartTooltip<ChartRow>
                    labelOf={({ from, to }) => format.dateRange(from, to)}
                    valueText={(value) => formatMetric(format, unit, value)}
                />
                {series.map(({ key, style: drawnAs }) =>
                    drawnAs === MetricStyle.Bar ? (
                        <ChartBar dataKey={key} key={key} />
                    ) : (
                        <ChartLine
                            dataKey={key}
                            hasDots={isDotted(rows.length)}
                            key={key}
                        />
                    ),
                )}
            </ComposedChart>
        </ChartContainer>
    );
}

function tickTextOf(
    format: LocaleFormat,
    unit: MetricUnit,
    scale: ValueScale,
): TickText {
    switch (unit) {
        case MetricUnit.Count: {
            return format.count;
        }
        case MetricUnit.Euros: {
            return euroTicks(format, scale);
        }
        case MetricUnit.Percent: {
            return percentTicks(format, scale);
        }
    }
}
