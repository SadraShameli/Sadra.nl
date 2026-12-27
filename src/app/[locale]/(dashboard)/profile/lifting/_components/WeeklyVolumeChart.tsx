'use client';

import dynamic from 'next/dynamic';

import { ChartSkeleton } from '~/components/ChartSkeleton';
import { latePart } from '~/components/latePart';

export const WeeklyVolumeChart = dynamic(
    latePart(async () => {
        const chart = await import('./WeeklyVolumeBars');
        return chart.default;
    }),
    { loading: () => <ChartSkeleton /> },
);
