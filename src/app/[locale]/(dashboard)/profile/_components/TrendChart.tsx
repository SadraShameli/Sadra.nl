'use client';

import dynamic from 'next/dynamic';

import { ChartSkeleton } from '~/components/ChartSkeleton';
import { latePart } from '~/components/latePart';

export const TrendChart = dynamic(
    latePart(async () => {
        const chart = await import('~/components/ui/chart/time-line-chart');
        return chart.default;
    }),
    { loading: () => <ChartSkeleton /> },
);
