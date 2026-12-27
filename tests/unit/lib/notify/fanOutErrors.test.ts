import { createElement, type ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EmailKind } from '~/lib/email/EmailKind';
import { EmailMessage } from '~/lib/email/message';
import { scheduleFanOut } from '~/lib/notify';

import { createFakeDatabase } from '~tests/unit/server/fakeDatabase';

const state = vi.hoisted(() => ({
    captureError: vi.fn(),
    keepMail:
        vi.fn<(db: unknown, message: { to: string }) => Promise<boolean>>(),
}));

vi.mock('~/lib/observability/logger', () => ({
    captureError: state.captureError,
}));
vi.mock('~/lib/email', () => ({ keepMail: state.keepMail }));
vi.mock('~/server/db', async () => {
    const { databaseSchema } = await import('~/server/db/databaseSchema');
    return databaseSchema;
});

const SUBSCRIBERS = [
    { email: 'first@x.test', id: 'user-1' },
    { email: 'second@x.test', id: 'user-2' },
];
const KEPT = ['savepoint sp1', 'release savepoint sp1'];
const UNDONE = ['savepoint sp1', 'rollback to savepoint sp1'];

class AlertEmail extends EmailMessage {
    readonly kind = EmailKind.LoudnessAlert;
    readonly subject = 'Alert';

    constructor(readonly to: string) {
        super();
    }

    content(): ReactElement {
        return createElement('p', null, 'Alert');
    }
}

async function fanOut(): Promise<string[]> {
    const { database, queries } = createFakeDatabase(({ text }) =>
        text.startsWith('select') ? SUBSCRIBERS : [],
    );
    await database.transaction((transaction) =>
        scheduleFanOut(
            transaction,
            'loudness_alert',
            (_, to) => new AlertEmail(to),
            'notify.test',
        ),
    );
    return queries
        .map(({ text }) => text)
        .filter((text) => !text.startsWith('select'));
}

beforeEach(() => {
    vi.resetAllMocks();
    state.keepMail.mockResolvedValue(true);
});

describe('scheduleFanOut', () => {
    it('keeps one mail for everybody who wants it, in the same transaction', async () => {
        await expect(fanOut()).resolves.toEqual([
            'begin',
            ...KEPT,
            ...KEPT,
            ...KEPT,
            'commit',
        ]);
        expect(state.keepMail.mock.calls.map(([, { to }]) => to)).toEqual([
            'first@x.test',
            'second@x.test',
        ]);
        expect(state.captureError).not.toHaveBeenCalled();
    });

    it('leaves out only who it failed for, and reports no address', async () => {
        state.keepMail.mockRejectedValueOnce(new Error('no room'));

        await expect(fanOut()).resolves.toEqual([
            'begin',
            ...KEPT,
            ...UNDONE,
            ...KEPT,
            'commit',
        ]);
        expect(state.captureError).toHaveBeenCalledOnce();
        const reported = JSON.stringify(state.captureError.mock.calls);
        expect(reported).toContain('loudness_alert');
        expect(reported).toContain('user-1');
        expect(reported).not.toContain('@x.test');
    });
});
