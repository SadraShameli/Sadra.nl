import { useEffect } from 'react';

import { reportError } from '~/lib/observability/browserReports';

export function useReportedError(error: Error): void {
    useEffect(() => {
        reportError(error);
    }, [error]);
}
