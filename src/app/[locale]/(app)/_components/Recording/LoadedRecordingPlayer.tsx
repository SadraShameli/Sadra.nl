'use client';

import dynamic from 'next/dynamic';

import { RecordingCard } from './RecordingCard';

export const LoadedRecordingPlayer = dynamic(
    () => import('./ConnectedRecordingPlayer'),
    {
        loading: () => <RecordingCard aria-busy className="min-h-136" />,
    },
);
