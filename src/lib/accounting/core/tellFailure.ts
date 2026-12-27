import 'server-only';

import { hideFigures } from '~/lib/observability/figures';
import {
    captureError,
    type Fields,
    logger,
} from '~/lib/observability/logger';

import { isExpectedAnswer } from './provider-error';

export function tellFailure(
    error: unknown,
    step: string,
    fields: Fields = {},
): void {
    if (isExpectedAnswer(error)) {
        logger.warn(`[accounting.${step}] failed`, { ...fields, err: error });
        return;
    }
    hideFigures(error, step);
    captureError(error, { fields, tag: `accounting.${step}` });
}
