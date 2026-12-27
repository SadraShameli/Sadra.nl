'use client';

import { useTranslations } from 'next-intl';
import { type ComponentType, lazy, Suspense } from 'react';

import { Button } from '~/components/ui/button';
import { useReportedError } from '~/components/useReportedError';

export enum SectionErrorScope {
    Dashboard = 'dashboard',
    Page = 'page',
    Panel = 'panel',
}

export interface SectionErrorProperties {
    readonly error: Error & { digest?: string };
    readonly retry: () => void;
}

export interface SectionErrorScreenProperties {
    readonly retry: () => void;
    readonly scope: SectionErrorScope;
    readonly section: string;
}

interface LoadedScreen {
    readonly default: ComponentType<SectionErrorScreenProperties>;
}

const SectionErrorScreen = lazy(async (): Promise<LoadedScreen> => {
    try {
        return await import('./SectionErrorScreen');
    } catch {
        return { default: PlainSectionError };
    }
});

export function SectionError({
    error,
    retry,
    scope = SectionErrorScope.Page,
    section,
}: SectionErrorProperties & {
    readonly scope?: SectionErrorScope;
    readonly section: string;
}) {
    useReportedError(error);
    return (
        <Suspense fallback={null}>
            <SectionErrorScreen retry={retry} scope={scope} section={section} />
        </Suspense>
    );
}

function PlainSectionError({ scope, section }: SectionErrorScreenProperties) {
    const t = useTranslations('common');
    return (
        <div
            className="m-auto flex max-w-prose flex-col items-center gap-4 p-6 text-center"
            role="alert"
        >
            <p>{t('error.panelTitle', { section })}</p>
            <p className="text-ink-muted">
                {t('error.sectionLead', { scope })}
            </p>
            <Button onClick={() => window.location.reload()} type="button">
                {t('actions.tryAgain')}
            </Button>
        </div>
    );
}
