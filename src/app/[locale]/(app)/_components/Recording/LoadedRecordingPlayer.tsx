'use client';

import dynamic from 'next/dynamic';

import { latePart } from '~/components/latePart';

import { RecordingCard } from './RecordingCard';

export const LoadedRecordingPlayer = dynamic(
    latePart(async () => {
        const player = await import('./ConnectedRecordingPlayer');
        return player.default;
    }),
    {
        loading: () => <RecordingCard aria-busy className="min-h-136" />,
    },
);
