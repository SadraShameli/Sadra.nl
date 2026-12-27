import { useEffect } from 'react';

export function useReportedError(error: unknown): null | string {
    const number = numberOf(error);
    useEffect(() => {
        if (number === null) reportError(error);
    }, [error, number]);
    return number;
}

function numberOf(error: unknown): null | string {
    return error instanceof Error &&
        'digest' in error &&
        typeof error.digest === 'string'
        ? error.digest
        : null;
}
