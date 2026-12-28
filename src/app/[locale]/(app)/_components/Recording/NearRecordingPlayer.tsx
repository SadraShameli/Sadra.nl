'use client';

import { useTranslations } from 'next-intl';
import { lazy } from 'react';

import { latePart } from '~/components/latePart';
import { NearViewport } from '~/components/NearViewport';
import { PanelErrorBoundary } from '~/components/PanelErrorBoundary';

import { RecordingCard } from './RecordingCard';

const EARLY_PX = 6000;

const ConnectedRecordingPlayer = lazy(
    latePart(async () => {
        const player = await import('./ConnectedRecordingPlayer');
        return player.default;
    }),
);

export function NearRecordingPlayer() {
    const t = useTranslations('navigation.homeSections');
    return (
        <PanelErrorBoundary section={t('recordings')}>
            <div className="w-full min-w-0">
                <NearViewport
                    early={EARLY_PX}
                    fallback={<RecordingCard aria-busy className="min-h-136" />}
                >
                    <ConnectedRecordingPlayer />
                </NearViewport>
            </div>
        </PanelErrorBoundary>
    );
}
