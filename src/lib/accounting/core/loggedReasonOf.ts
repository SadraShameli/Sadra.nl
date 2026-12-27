import 'server-only';

import type { ErrorTextList } from '~/lib/i18n/ErrorText';
import type { Fields } from '~/lib/observability/logger';

import { reasonOf } from './ExplainedError';
import { tellFailure } from './tellFailure';

export function loggedReasonOf(
    error: unknown,
    step: string,
    fields: Fields = {},
): ErrorTextList {
    tellFailure(error, step, fields);
    return reasonOf(error);
}
