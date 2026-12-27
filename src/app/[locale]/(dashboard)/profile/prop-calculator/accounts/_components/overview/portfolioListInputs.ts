import type { z } from 'zod';

import type {
    eventListSchema,
    ledgerListSchema,
} from '~/lib/schemas/propAccounts';

export const EVENT_LIST_INPUT: Readonly<z.input<typeof eventListSchema>> =
    Object.freeze({});

export const LEDGER_LIST_INPUT: Readonly<z.input<typeof ledgerListSchema>> =
    Object.freeze({});
