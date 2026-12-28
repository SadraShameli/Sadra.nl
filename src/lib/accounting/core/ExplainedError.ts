import { ZodError } from 'zod';

import {
    errorText,
    type ErrorTextList,
    errorTextList,
    isErrorText,
} from '~/lib/i18n/ErrorText';
import { errorTextIn } from '~/lib/i18n/errorTextIn';
import { Locale } from '~/lib/i18n/Locale';

const FETCH_FAILED = 'fetch failed';

export const englishErrorText = errorTextIn(Locale.English);

export class ExplainedError extends Error {
    constructor(
        readonly detail: string,
        options?: ErrorOptions,
    ) {
        super(englishErrorText(detail), options);
        this.name = 'ExplainedError';
    }
}

export class UnforeseenError extends ExplainedError {
    constructor(detail: string) {
        super(detail);
        this.name = 'UnforeseenError';
    }
}

export class TimedOutError extends UnforeseenError {
    constructor(detail: string) {
        super(detail);
        this.name = 'TimedOutError';
    }
}

export function explanationOf(error: unknown): string {
    return error instanceof ExplainedError
        ? error.detail
        : plainExplanationOf(error);
}

export function reasonOf(error: unknown): ErrorTextList {
    return errorTextList([explanationOf(error)], '');
}

function plainExplanationOf(error: unknown): string {
    if (error instanceof ZodError) {
        const explained = error.issues.find(({ message }) =>
            isErrorText(message),
        );
        return explained?.message ?? errorText('accounting.dataUnreadable');
    }
    return errorText(
        error instanceof TypeError && error.message === FETCH_FAILED
            ? 'accounting.noAnswer'
            : 'accounting.unexpected',
    );
}
