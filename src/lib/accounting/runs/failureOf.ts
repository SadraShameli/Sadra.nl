import { englishErrorText } from '~/lib/accounting/core/ExplainedError';
import type { RunFailure } from '~/lib/accounting/runs/types';

export function failureOf(message: string): RunFailure {
    const error = englishErrorText(message);
    return error === message ? { error } : { error, errorText: message };
}
