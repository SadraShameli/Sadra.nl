'use client';

import { lazy, Suspense, useState } from 'react';

import type { SetupChecklistCardModel } from '~/app/[locale]/(dashboard)/profile/prop-calculator/accounts/_components/overview/hubPortfolio';

import { HubToolCards } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/HubToolCards';
import { latePart } from '~/components/latePart';
import { ScopedMessages } from '~/components/ScopedMessages';

import { HubAccountsTeaser } from './HubAccountsTeaser';
import { HubRecentTools } from './HubRecentTools';

const HubSetup = lazy(
    latePart(async () => {
        const part = await import('./HubSetup');
        return part.default;
    }),
);

export function HubBody() {
    const [setup, setSetup] = useState<null | SetupChecklistCardModel>(null);
    return (
        <div className="flex flex-col gap-6">
            <HubAccountsTeaser onSetupChange={setSetup} />
            <HubToolCards />
            <HubRecentTools />
            {setup !== null && !setup.isComplete && (
                <Suspense fallback={null}>
                    <ScopedMessages namespaces={['propOverview']}>
                        <HubSetup model={setup} />
                    </ScopedMessages>
                </Suspense>
            )}
        </div>
    );
}
