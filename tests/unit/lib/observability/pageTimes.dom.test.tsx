import type * as Sentry from '@sentry/nextjs';
import { expect, it } from 'vitest';
import { z } from 'zod';

import { BROWSER, reportOptions } from '~/lib/observability/scrub';

type BrowserSdk = Pick<
    typeof Sentry,
    'captureException' | 'createTransport' | 'flush' | 'init'
>;
type Send = (value: number, entry: object) => void;

interface PageTimes {
    readonly _sendClsSpan: Send;
    readonly _sendInpSpan: Send;
    readonly _sendLcpSpan: Send;
}

const PACKAGES = `${process.cwd()}/node_modules/@sentry`;
const TIMES = `${PACKAGES}/browser-utils/build/cjs`;
const LABEL = 'noor, dorpsstraat 12';

const sdkSchema = z.custom<BrowserSdk>(
    (value) => typeof value === 'object' && value !== null && 'init' in value,
);
const timesSchema = z.custom<PageTimes>(
    (value) =>
        typeof value === 'object' && value !== null && '_sendInpSpan' in value,
);
const describingSchema = z.object({
    htmlTreeAsString: z.custom<(element: Element) => string>(
        (value) => typeof value === 'function',
    ),
});

it('says how long a page took and not what stood on it or was clicked', async () => {
    const sdk = sdkSchema.parse(
        await import(`${PACKAGES}/nextjs/build/cjs/client/index.js`),
    );
    const times = timesSchema.parse(
        await import(`${TIMES}/web-vitals/spans.js`),
    );
    const { htmlTreeAsString } = describingSchema.parse(
        await import(`${TIMES}/htmlTreeAsString.js`),
    );
    const sent: string[] = [];
    const transport = (options: Parameters<BrowserSdk['createTransport']>[0]) =>
        sdk.createTransport(options, ({ body }) => {
            sent.push(
                typeof body === 'string'
                    ? body
                    : new TextDecoder().decode(body),
            );
            return Promise.resolve({ statusCode: 200 });
        });
    sdk.init({
        ...reportOptions({
            dsn: 'https://invented@errors.example.test/1',
            hasWords: true,
            program: BROWSER,
        }),
        tracesSampler: () => 1,
        transport,
    });
    const button = document.createElement('button');
    button.setAttribute('aria-label', LABEL);
    button.id = 'noor';
    document.body.append(button);
    expect(htmlTreeAsString(button)).toContain(LABEL);

    const startTime = performance.now();
    button.click();
    times._sendInpSpan(12, {
        duration: 12,
        name: 'pointerdown',
        startTime,
        target: button,
    });
    times._sendClsSpan(0.2, { sources: [{ node: button }], startTime });
    times._sendLcpSpan(1200, {
        element: button,
        id: button.id,
        startTime,
        url: 'https://site.example.test/noor.png',
    });
    sdk.captureException(new Error('the page broke'));
    await sdk.flush(5000);
    button.remove();
    const text = sent.join('\n');

    for (const vital of ['cls', 'inp', 'lcp']) {
        expect(text).toContain(`browser.web_vital.${vital}.value`);
    }
    expect(text).toContain('the page broke');
    expect(text).not.toMatch(/noor|dorpsstraat/iu);
});
