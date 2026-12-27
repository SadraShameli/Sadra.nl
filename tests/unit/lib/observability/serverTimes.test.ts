import {
    captureException,
    flush,
    getCurrentScope,
    init,
    startNewTrace,
    startSpan,
} from '@sentry/nextjs';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { reportOptions } from '~/lib/observability/scrub';

import { ReportReceiver } from '~tests/stubs/ReportReceiver';

const PLANTED = /noor|savings/iu;
const REFUSAL = 'Failed query: select "savings"\nparams: noor';

let receiver: ReportReceiver;

beforeAll(async () => {
    receiver = await ReportReceiver.start();
    init({
        ...reportOptions({
            dsn: receiver.dsn,
            hasWords: true,
            program: 'web',
        }),
        tracesSampleRate: 1,
    });
});

afterAll(async () => {
    getCurrentScope().setClient(undefined);
    await receiver.stop();
});

it('sends the times of the server without its addresses and refused queries', async () => {
    const refusal = new DrizzleQueryError(
        'select "savings"',
        ['noor'],
        new Error('invalid input: "noor"'),
    );
    startNewTrace(() =>
        startSpan(
            {
                attributes: {
                    'http.target': '/api/trpc/user.find?input=noor',
                    'url.full': 'https://a.test/api/trpc/user.find?input=noor',
                    'url.query': 'input=noor',
                },
                name: 'GET /api/trpc/user.find?input=noor',
                op: 'http.server',
            },
            () => {
                startSpan(
                    {
                        attributes: { 'db.query.text': REFUSAL },
                        name: 'select "savings"',
                        op: 'db.query',
                    },
                    (span) => {
                        span.setStatus({ code: 2, message: REFUSAL });
                    },
                );
                captureException(refusal);
            },
        ),
    );
    await flush(5000);
    expect(await receiver.errorsUntil(1)).toHaveLength(1);
    const sent = receiver.reports.map(({ text }) => text).join('\n');

    expect(sent).toContain('GET /api/trpc/user.find');
    expect(sent).toContain('"db.query"');
    expect(sent).not.toMatch(PLANTED);
});
