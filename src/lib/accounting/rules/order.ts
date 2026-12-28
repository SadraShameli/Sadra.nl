import { asc } from 'drizzle-orm';

import { accountingRule } from '~/server/db/schemas/accounting';

export const RULE_ORDER = [
    asc(accountingRule.sortOrder),
    asc(accountingRule.createdAt),
    asc(accountingRule.id),
];
