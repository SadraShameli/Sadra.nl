'use client';

import dynamic from 'next/dynamic';

import { ChartSkeleton } from '~/components/ChartSkeleton';

export const OutcomeChart = dynamic(
    async () => {
        const chart = await import('./OutcomeBarChart');
        return chart.OutcomeBarChart;
    },
    { loading: () => <ChartSkeleton /> },
);
