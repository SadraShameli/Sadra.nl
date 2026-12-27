import type { AnyPgColumn } from 'drizzle-orm/pg-core';

import { type SQL, sql } from 'drizzle-orm';

export function integerById(
    id: AnyPgColumn,
    values: readonly (readonly [string, number])[],
): SQL<number> {
    const lastValueFirst = values
        .toReversed()
        .map(([key, value]) => sql`when ${id} = ${key} then ${value}::integer`);
    return sql<number>`case ${sql.join(lastValueFirst, sql.raw(' '))} end`;
}

export function positionById(
    id: AnyPgColumn,
    orderedIds: readonly string[],
): SQL<number> {
    return integerById(
        id,
        orderedIds.map((key, index) => [key, index]),
    );
}
