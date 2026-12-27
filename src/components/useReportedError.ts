import { useEffect } from 'react';

import { reportError } from '~/lib/observability/browserReports';

export function useReportedError(error: unknown): void {
    useEffect(() => {
        reportError(error);
    }, [error]);
}
