import { expect, it } from 'vitest';
import {
    createFakeDatabase,
    TransactionStep,
    transactionSteps,
} from '~tests/unit/server/fakeDatabase';

import { authDatabaseAdapter } from '~/lib/auth/databaseAdapter';

function where(field: string) {
    return [{ field, value: 'user-1' }];
}

it('undoes a user delete as a whole when one statement is refused', async () => {
    const { database, queries } = createFakeDatabase(({ text }) => {
        if (text.startsWith('delete from "sadranl_user"')) {
            throw new Error('refused by a foreign key');
        }
        return [];
    });
    const adapter = authDatabaseAdapter(database)({});

    await expect(
        adapter.transaction(async (transaction) => {
            await transaction.deleteMany({
                model: 'account',
                where: where('userId'),
            });
            await transaction.deleteMany({ model: 'user', where: where('id') });
        }),
    ).rejects.toThrow();

    expect(transactionSteps(queries)).toEqual([
        TransactionStep.Begin,
        TransactionStep.Rollback,
    ]);
});

it('reads a login and its person in one question', async () => {
    const { database, queries } = createFakeDatabase(() => []);
    const adapter = authDatabaseAdapter(database)({
        advanced: { database: { joins: true } },
    });

    await adapter.findOne({
        join: { user: true },
        model: 'session',
        where: [{ field: 'token', value: 'token-1' }],
    });

    expect(queries).toHaveLength(1);
    expect(queries[0]?.text).toContain('from "sadranl_session"');
    expect(queries[0]?.text).toContain('from "sadranl_user"');
});
