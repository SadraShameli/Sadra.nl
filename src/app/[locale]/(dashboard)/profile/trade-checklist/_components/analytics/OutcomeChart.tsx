'use client';

import dynamic from 'next/dynamic';

import { ChartSkeleton } from '~/components/ChartSkeleton';
import { latePart } from '~/components/latePart';

export const OutcomeChart = dynamic(
    latePart(async () => {
        const chart = await import('./OutcomeBarChart');
        return chart.OutcomeBarChart;
    }),
    { loading: () => <ChartSkeleton /> },
);
