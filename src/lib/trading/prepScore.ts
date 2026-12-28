import { PREP_CHECK_KEYS, type PrepChecks } from './types';

const FULL_SCORE = 100;

export function prepScore(checks: PrepChecks): number {
    const done = PREP_CHECK_KEYS.filter((key) => checks[key]).length;
    return (done / PREP_CHECK_KEYS.length) * FULL_SCORE;
}
