'use client';

import { lazy, Suspense } from 'react';

import { useReportedError } from '~/components/useReportedError';

const SectionErrorScreen = lazy(() => import('./SectionErrorScreen'));

export enum SectionErrorScope {
    Dashboard = 'dashboard',
    Page = 'page',
    Panel = 'panel',
}

export interface SectionErrorProperties {
    readonly error: Error & { digest?: string };
    readonly retry: () => void;
}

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
