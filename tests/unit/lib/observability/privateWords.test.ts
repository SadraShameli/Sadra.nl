import { getCurrentScope } from '@sentry/nextjs';
import { TRPCError } from '@trpc/server';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ReportReceiver } from '~tests/stubs/ReportReceiver';

import { RequestPurpose } from '~/lib/accounting/core/answerText';
import { HeldBookingError } from '~/lib/accounting/core/BookingLookup';
import { ExplainedError } from '~/lib/accounting/core/ExplainedError';
import { parseVatCode } from '~/lib/accounting/providers/eboekhouden/enums';
import { MoneybirdApiError } from '~/lib/accounting/providers/moneybird/errors';
import { errorText } from '~/lib/i18n/ErrorText';
import { captureError } from '~/lib/observability/logger';
import { startServerReports } from '~/lib/observability/server-sentry';
import { addressOfVisitor } from '~/lib/observability/visitorAddress';
import { AccountRowShapeError } from '~/lib/prop-accounts/core/AccountTracking';
import { PropInvalidStoredRecordError } from '~/lib/prop-accounts/server/PropAccountRepo';
import { IsoDateError } from '~/lib/prop-calculator/core/lib/isoDate';
import { PropRecord } from '~/lib/schemas/propAccountOutputs';

vi.mock('~/server/db', () => ({ db: {} }));

const PRIVATE = {
    amount: '1234,56',
    label: 'savings',
    payee: 'Voorbeeldwinkel',
} as const;
const ANSWER = `Invoice of ${PRIVATE.payee} for ${PRIVATE.amount} exists`;

let receiver: ReportReceiver;

function refusalOf(vatCode: string): unknown {
    try {
        return parseVatCode(vatCode);
    } catch (error) {
        return error;
    }
}

beforeAll(async () => {
    receiver = await ReportReceiver.start();
    startServerReports(receiver.dsn, addressOfVisitor);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

afterAll(async () => {
    getCurrentScope().setClient(undefined);
    await receiver.stop();
});

it.each([
    [
        'the answer of a bookkeeping provider',
        new MoneybirdApiError(500, { error: ANSWER }, RequestPurpose.Booking),
        ['Error', 'MoneybirdApiError'],
    ],
    [
        'a booking that was held back',
        new HeldBookingError(
            errorText('accounting.csvColumnMissing', {
                column: PRIVATE.amount,
                label: PRIVATE.payee,
            }),
            { cause: new TypeError(`No row for ${PRIVATE.payee}`) },
        ),
        ['TypeError', 'HeldBookingError'],
    ],
    [
        'an answer of a procedure',
        new TRPCError({
            cause: new ExplainedError(
                errorText('accounting.csvColumnMissing', {
                    column: PRIVATE.amount,
                    label: PRIVATE.payee,
                }),
            ),
            code: 'INTERNAL_SERVER_ERROR',
            message: ANSWER,
        }),
        ['ExplainedError', 'TRPCError'],
    ],
    [
        'a stored account that cannot be read',
        new PropInvalidStoredRecordError(
            PropRecord.Account,
            null,
            'account-1',
            PRIVATE.label,
        ),
        ['PropInvalidStoredRecordError'],
    ],
    [
        'a refused input',
        z.strictObject({}).safeParse({ [ANSWER]: 1 }).error,
        ['ZodError'],
    ],
    [
        'a date that was typed',
        new IsoDateError(`Not a calendar date: "${PRIVATE.label}"`, 'x'),
        ['IsoDateError'],
    ],
    [
        'an account that was imported by hand',
        new AccountRowShapeError('account-1', PRIVATE.label, PRIVATE.payee),
        ['AccountRowShapeError'],
    ],
    ['a code that was typed', refusalOf(PRIVATE.label), ['Error']],
])('a report never repeats %s', async (name, error, kinds) => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', receiver.dsn);
    const before = receiver.errors.length;
    captureError(error, { fields: { payee: PRIVATE.payee }, tag: 'private' });
    const reports = await receiver.errorsUntil(before + 1);

    expect(reports, name).toHaveLength(before + 1);
    expect(reports.at(-1)).toMatchObject({
        exception: { values: kinds.map((type) => ({ type })) },
        tags: { program: 'web', tag: 'private', times: 1 },
    });
    const sent = receiver.reports.map(({ text }) => text).join('\n');
    for (const secret of Object.values(PRIVATE)) {
        expect(sent).not.toContain(secret);
    }
});
