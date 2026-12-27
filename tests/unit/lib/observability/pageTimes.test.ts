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

import { cleanSpan, reportOptions } from '~/lib/observability/scrub';

import { ReportReceiver } from '~tests/stubs/ReportReceiver';

const LABEL = 'button[aria-label="noor voorbeeld, dorpsstraat 12"]';
const PLANTED = /noor|voorbeeld|dorpsstraat|savings/iu;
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

it.each(['cls', 'inp', 'lcp'])(
    'says how long a page took and not what stood on it: %s',
    (vital) => {
        const span = cleanSpan(
            {
                attributes: {
                    'browser.web_vital.cls.source.1': LABEL,
                    'browser.web_vital.inp.target': LABEL,
                    'browser.web_vital.lcp.element': LABEL,
                    'browser.web_vital.lcp.id': LABEL,
                    'browser.web_vital.lcp.url': 'https://a.test/noor.png',
                    [`browser.web_vital.${vital}.value`]: 12,
                    'ui.component_name': LABEL,
                },
                end_timestamp: 2,
                is_segment: false,
                name: 'Interaction to next paint',
                span_id: 'a1',
                start_timestamp: 1,
                status: 'ok',
                trace_id: 'b2',
            },
            true,
        );

        expect(span.attributes).toEqual({
            [`browser.web_vital.${vital}.value`]: 12,
        });
        expect(JSON.stringify(span)).not.toMatch(PLANTED);
    },
);

it('keeps no line of what a visitor clicked, typed or opened', () => {
    const { beforeBreadcrumb, maxBreadcrumbs } = reportOptions({
        dsn: receiver.dsn,
        hasWords: true,
        program: 'browser',
    });

    expect(beforeBreadcrumb?.({ category: 'ui.click', message: LABEL })).toBe(
        null,
    );
    expect(maxBreadcrumbs).toBe(0);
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
