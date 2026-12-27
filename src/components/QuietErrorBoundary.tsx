'use client';

import { catchError, type ErrorInfo } from 'next/error';
import { useEffect } from 'react';

import { reportError } from '~/lib/observability/browserReports';

function QuietErrorFallback(_properties: object, { error }: ErrorInfo) {
    return <ReportedFailure error={error} />;
}

function ReportedFailure({ error }: Pick<ErrorInfo, 'error'>) {
    useEffect(() => {
        reportError(error);
    }, [error]);
    return null;
}

export const QuietErrorBoundary = catchError(QuietErrorFallback);
