'use client';

import { ChartNoAxesColumn, ChevronDown } from 'lucide-react';
import { type ReactNode, Suspense, useId, useState } from 'react';

import { ChartSize, ChartSkeleton } from '~/components/ChartSkeleton';
import { SegmentedSwitch } from '~/components/dashboard';
import { keptPart } from '~/components/keptPart';
import { useIsPagePending } from '~/components/PendingPage';
import { ToolPanel } from '~/components/ToolPanel';
import { Button } from '~/components/ui/button';
import type { ChartConfig } from '~/components/ui/chart';
import { ChartEmpty } from '~/components/ui/chart/chart-empty';
import {
    type SeriesLook,
    SeriesPatterns,
    SeriesShape,
    SeriesSwatch,
} from '~/components/ui/chart/series-look';
import { valueScaleOf } from '~/components/ui/chart/value-scale';
import {
    DataTable,
    type DataTableColumn,
    DataTableColumnKind,
} from '~/components/ui/data-table';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { useDoesMediaMatch } from '~/components/useDoesMediaMatch';
import type { AccountingChartPeriod } from '~/lib/accounting/visualization';
import { useText } from '~/lib/i18n/useText';
import { cn } from '~/lib/utilities';

import type { ChartRow } from './AccountingPlot';
import { type MetricKey, MetricStyle } from './MetricKey';
import { MetricUnit, MetricValue } from './MetricValue';

export { MetricKey, MetricStyle } from './MetricKey';

export const useAccountingPlot = keptPart(async () => {
    const plot = await import('./AccountingPlot');
    return plot.AccountingPlot;
});

export interface AccountingMetric<T extends AccountingChartPeriod> {
    readonly key: MetricKey;
    readonly label: string;
    readonly look: SeriesLook;
    readonly style: MetricStyle;
    readonly unit: MetricUnit;
    readonly value: (point: T) => null | number;
}

type MetricColumn = Pick<
    AccountingMetric<AccountingChartPeriod>,
    'key' | 'label' | 'unit'
>;

const WIDE_SCREEN = '(width >= 768px)';
const PERIOD_START: keyof AccountingChartPeriod = 'from';
const SERIES_SHAPE: Readonly<Record<MetricStyle, SeriesShape>> = {
    [MetricStyle.Bar]: SeriesShape.Bar,
    [MetricStyle.Line]: SeriesShape.Line,
};

export function AccountingChart<T extends AccountingChartPeriod>({
    description,
    metrics,
    points,
    scaledWith = metrics,
    size = ChartSize.Standard,
    tableMetrics = [],
    title,
}: {
    readonly description: ReactNode;
    readonly metrics: readonly AccountingMetric<T>[];
    readonly points: readonly T[];
    readonly scaledWith?: readonly AccountingMetric<T>[];
    readonly size?: ChartSize;
    readonly tableMetrics?: readonly Omit<
        AccountingMetric<T>,
        'look' | 'style'
    >[];
    readonly title: string;
}) {
    const { t } = useText('accounting.visualizations.chart');
    const isPending = useIsPagePending();
    const { Part: AccountingPlot } = useAccountingPlot();
    const headingId = useId();
    const descriptionId = useId();
    const patternPrefix = useId();
    const allKeys = metrics.map(({ key }) => key);
    const isWide = useDoesMediaMatch(WIDE_SCREEN);
    const [chosen, setChosen] = useState<null | readonly string[]>(null);
    const [style, setStyle] = useState(MetricStyle.Bar);
    const styleOf = (metric: AccountingMetric<T>) =>
        style === MetricStyle.Line ? MetricStyle.Line : metric.style;
    const shapeOf = (metric: AccountingMetric<T>) =>
        SERIES_SHAPE[styleOf(metric)];
    const hasBars = metrics.some((metric) => metric.style === MetricStyle.Bar);
    const shown =
        chosen ??
        (isPending || isWide || !hasBars
            ? allKeys
            : metrics
                  .filter((metric) => metric.style === MetricStyle.Bar)
                  .map(({ key }) => key));
    const visible = metrics.filter(({ key }) => shown.includes(key));
    const unit = metrics[0]?.unit ?? MetricUnit.Euros;
    const config: ChartConfig = Object.fromEntries(
        visible.map((metric) => [
            metric.key,
            {
                label: metric.label,
                look: metric.look,
                shape: shapeOf(metric),
            },
        ]),
    );
    const columns = [...visible, ...tableMetrics];
    const chartRows = points.map((point) =>
        columns.reduce<ChartRow>(
            (row, metric) => ({ ...row, [metric.key]: metric.value(point) }),
            { from: point.from, label: point.label, to: point.to },
        ),
    );
    const measured = scaledWith === metrics ? visible : scaledWith;
    const scale = valueScaleOf(
        measured.flatMap((metric) =>
            points.map((point) => metric.value(point)),
        ),
        { hasZero: true, isWhole: unit === MetricUnit.Count },
    );

    return (
        <ToolPanel
            actions={
                hasBars ? (
                    <SegmentedSwitch
                        label={t('styleOf', { title })}
                        onValueChange={setStyle}
                        options={[
                            { label: t('bars'), value: MetricStyle.Bar },
                            { label: t('lines'), value: MetricStyle.Line },
                        ]}
                        value={style}
                    />
                ) : undefined
            }
            description={<span id={descriptionId}>{description}</span>}
            title={title}
            titleId={headingId}
        >
            {metrics.length > 1 && (
                <ToggleGroup
                    aria-label={t('seriesOf', { title })}
                    className="relative grid w-full grid-cols-2 gap-x-2 gap-y-0 md:-ml-2 md:flex md:w-auto md:flex-wrap md:justify-start"
                    onValueChange={(next) =>
                        setChosen(next.length > 0 ? next : allKeys)
                    }
                    size="sm"
                    type="multiple"
                    value={[...shown]}
                    variant="bare"
                >
                    <SeriesPatterns prefix={patternPrefix} />
                    {metrics.map((metric) => (
                        <ToggleGroupItem
                            className="justify-start px-0 text-left text-xs font-normal whitespace-normal text-ink hover:text-ink data-[state=off]:opacity-50 md:px-2"
                            key={metric.key}
                            value={metric.key}
                        >
                            <SeriesSwatch
                                look={metric.look}
                                patternPrefix={patternPrefix}
                                shape={shapeOf(metric)}
                            />
                            {metric.label}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            )}
            {isPending || AccountingPlot === null ? (
                <ChartSkeleton size={size} />
            ) : (
                <Suspense fallback={<ChartSkeleton size={size} />}>
                    <AccountingPlot
                        config={config}
                        descriptionId={descriptionId}
                        isWide={isWide}
                        rows={chartRows}
                        scale={scale}
                        series={visible.map((metric) => ({
                            key: metric.key,
                            style: styleOf(metric),
                        }))}
                        size={size}
                        style={style}
                        unit={unit}
                    />
                </Suspense>
            )}
            <ChartData metrics={columns} rows={chartRows} title={title} />
        </ToolPanel>
    );
}

export function AccountingChartNotice({
    description,
    notice,
    size = ChartSize.Standard,
    title,
}: {
    readonly description: string;
    readonly notice: string;
    readonly size?: ChartSize;
    readonly title: string;
}) {
    return (
        <ToolPanel description={description} title={title}>
            <ChartEmpty icon={ChartNoAxesColumn} size={size} title={notice} />
        </ToolPanel>
    );
}

function ChartData({
    metrics,
    rows,
    title,
}: {
    readonly metrics: readonly MetricColumn[];
    readonly rows: ChartRow[];
    readonly title: string;
}) {
    const { format, t } = useText('accounting.visualizations.chart');
    const [isOpen, setIsOpen] = useState(false);
    const columns: DataTableColumn<ChartRow>[] = [
        {
            accessorKey: PERIOD_START,
            cell: ({ row }) =>
                format.dateRange(row.original.from, row.original.to),
            header: t('period'),
            meta: { isRowHeader: true, kind: DataTableColumnKind.Date },
        },
        ...metrics.map(({ key, label, unit }): DataTableColumn<ChartRow> => ({
            accessorKey: key,
            cell: ({ row }) => (
                <MetricValue unit={unit} value={row.original[key] ?? null} />
            ),
            header: label,
            meta: { kind: DataTableColumnKind.Number },
        })),
    ];
    return (
        <>
            <Button
                aria-expanded={isOpen}
                aria-label={t(isOpen ? 'hideDataFor' : 'viewDataFor', {
                    title,
                })}
                className="self-start"
                onClick={() => setIsOpen(!isOpen)}
                size="sm"
                type="button"
                variant="outline"
            >
                {t(isOpen ? 'hideData' : 'viewData')}
                <ChevronDown
                    aria-hidden
                    className={cn(
                        'size-4 transition-transform',
                        isOpen && 'rotate-180',
                    )}
                />
            </Button>
            {isOpen && (
                <DataTable
                    aria-label={t('dataOf', { title })}
                    columns={columns}
                    data={rows}
                    filterPlaceholder={t('searchPeriods')}
                    initialSorting={[{ desc: false, id: PERIOD_START }]}
                    rowId={({ from }) => from}
                />
            )}
        </>
    );
}
