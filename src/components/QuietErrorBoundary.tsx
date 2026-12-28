'use client';

import { catchError, type ErrorInfo } from 'next/error';
import { useEffect } from 'react';

import { useReportedError } from '~/components/useReportedError';

function QuietErrorFallback(_properties: object, info: ErrorInfo) {
    return <ReportedFailure {...info} />;
}

function ReportedFailure({ error, retry }: ErrorInfo) {
    useReportedError(error);
    useEffect(() => {
        const lifetime = new AbortController();
        const { signal } = lifetime;
        const tryAgain = () => {
            if (document.visibilityState === 'visible' && navigator.onLine)
                retry();
        };
        document.addEventListener('visibilitychange', tryAgain, { signal });
        window.addEventListener('online', tryAgain, { signal });
        return () => lifetime.abort();
    }, [retry]);
    return null;
}

export const QuietErrorBoundary = catchError(QuietErrorFallback);
