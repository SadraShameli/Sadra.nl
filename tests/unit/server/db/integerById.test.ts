import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';

import { integerById, positionById } from '~/server/db/integerById';
import { tradingPlans } from '~/server/db/schemas/trading';

const dialect = new PgDialect();

describe('a number per id in one statement', () => {
    it('tells the database that each value is a whole number', () => {
        const query = dialect.sqlToQuery(
            integerById(tradingPlans.id, [
                ['first', 7],
                ['second', 3],
            ]),
        );
        const id = '"sadranl_trading_plan"."id"';
        expect(query.sql).toBe(
            `case when ${id} = $1 then $2::integer when ${id} = $3 then $4::integer end`,
        );
        expect(query.params).toEqual(['second', 3, 'first', 7]);
    });

    it('gives an id that comes twice its last place', () => {
        const { params } = dialect.sqlToQuery(
            positionById(tradingPlans.id, ['twice', 'once', 'twice']),
        );
        expect(params).toEqual(['twice', 2, 'once', 1, 'twice', 0]);
    });
});
