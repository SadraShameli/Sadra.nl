'use client';

import * as React from 'react';
import * as RechartsPrimitive from 'recharts';

import { CHART_SIZE_CLASS, ChartSize } from '~/components/ChartSkeleton';
import {
    CHART_FRAME_CLASS,
    ChartHeader,
    ChartXAxisLabel,
} from '~/components/ui/chart/chart-frame';
import { ChartNameContext } from '~/components/ui/chart/chart-name';
import {
    type SeriesLook,
    SeriesPatterns,
    SeriesShape,
    SeriesSwatch,
} from '~/components/ui/chart/series-look';
import { cn } from '~/lib/utilities';

export type ChartConfig = Readonly<Record<string, ChartSeries>>;

export interface ChartSeries {
    readonly isOutsideLegend?: boolean;
    readonly label: string;
    readonly look: SeriesLook;
    readonly shape?: SeriesShape;
}

type ChartContextProperties = {
    readonly config: ChartConfig;
    readonly patternPrefix: string;
};

const ChartContext = React.createContext<ChartContextProperties | null>(null);

export function useChart() {
    const context = React.useContext(ChartContext);

    if (!context) {
        throw new Error('useChart must be used within a <ChartContainer />');
    }

    return context;
}

const INITIAL_DIMENSION = { height: 200, width: 320 } as const;

const PLOT_CLASS =
    'relative flex min-h-0 w-full flex-1 justify-center [&_.recharts-cartesian-axis-tick-value]:fill-ink-muted! [&_.recharts-cartesian-grid_line[stroke="#ccc"]]:stroke-line-strong [&_.recharts-curve.recharts-tooltip-cursor]:stroke-line-hover [&_.recharts-layer]:outline-none [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-surface-high [&_.recharts-rectangle.recharts-tooltip-cursor]:stroke-none [&_.recharts-sector]:outline-none [&_.recharts-surface]:overflow-visible [&_.recharts-surface]:outline-none';

type ChartContainerProperties = React.ComponentProps<'div'> & {
    readonly children: React.ReactElement<React.AriaAttributes>;
    readonly config: ChartConfig;
    readonly hasLegend?: boolean;
    readonly size?: ChartSize | undefined;
    readonly xAxisLabel?: string;
    readonly yAxisLabel?: string;
};

export function ChartContainer({
    'aria-describedby': describedBy,
    'aria-label': label,
    'aria-labelledby': labelledBy,
    children,
    className,
    config,
    hasLegend = true,
    size = ChartSize.Standard,
    xAxisLabel,
    yAxisLabel,
    ...properties
}: ChartContainerProperties) {
    const patternPrefix = `chart-${React.useId().replaceAll(':', '')}`;
    const context = React.useMemo(
        () => ({ config, patternPrefix }),
        [config, patternPrefix],
    );
    const panelName = React.use(ChartNameContext);
    const ownName = { 'aria-label': label, 'aria-labelledby': labelledBy };
    const hasOwnName = label !== undefined || labelledBy !== undefined;
    const named = Object.entries(config).filter(
        ([, series]) => series.isOutsideLegend !== true,
    );
    return (
        <ChartContext.Provider value={context}>
            <div
                className={cn(
                    CHART_FRAME_CLASS,
                    CHART_SIZE_CLASS[size],
                    className,
                )}
                data-slot="chart"
                {...properties}
            >
                <SeriesPatterns prefix={patternPrefix} />
                <ChartHeader yAxisLabel={yAxisLabel}>
                    {hasLegend && named.length > 1 && (
                        <ul
                            className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0"
                            data-slot="chart-legend"
                        >
                            {named.map(([key, series]) => (
                                <li
                                    className="flex items-center gap-1.5"
                                    key={key}
                                >
                                    <SeriesSwatch
                                        look={series.look}
                                        patternPrefix={patternPrefix}
                                        shape={series.shape ?? SeriesShape.Line}
                                    />
                                    {series.label}
                                </li>
                            ))}
                        </ul>
                    )}
                </ChartHeader>
                <div className={PLOT_CLASS} data-slot="chart-plot">
                    <RechartsPrimitive.ResponsiveContainer
                        height="100%"
                        initialDimension={INITIAL_DIMENSION}
                        minHeight={0}
                        minWidth={0}
                        width="100%"
                    >
                        {React.cloneElement(children, {
                            ...(hasOwnName ? ownName : panelName),
                            'aria-describedby': describedBy,
                        })}
                    </RechartsPrimitive.ResponsiveContainer>
                </div>
                <ChartXAxisLabel>{xAxisLabel}</ChartXAxisLabel>
            </div>
        </ChartContext.Provider>
    );
}
