'use client';

import { useTranslations } from 'next-intl';
import { lazy } from 'react';

import { latePart } from '~/components/latePart';
import { NearViewport } from '~/components/NearViewport';
import { PanelErrorBoundary } from '~/components/PanelErrorBoundary';

import { PendingReadingSection } from './PendingReadings';

const EARLY_PX = 6000;

const ConnectedReading = lazy(
    latePart(async () => {
        const reading = await import('./ConnectedReading');
        return reading.default;
    }),
);

export function NearReading() {
    const t = useTranslations('navigation.homeSections');
    return (
        <PanelErrorBoundary section={t('readings')}>
            <NearViewport early={EARLY_PX} fallback={<PendingReadingSection />}>
                <ConnectedReading />
            </NearViewport>
        </PanelErrorBoundary>
    );
}
