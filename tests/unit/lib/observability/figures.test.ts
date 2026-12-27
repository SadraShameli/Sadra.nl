import { beforeEach, describe, expect, it, vi } from 'vitest';

import { hideFiguresAt } from '~/lib/observability/figures';
import { holdsData } from '~/lib/observability/scrub';
import { parseUsdCents } from '~/lib/prop-accounts/core/UsdCents';

type Processor = (
    report: object,
    hint: { readonly originalException?: unknown },
) => object;

const startBrowserReports = vi.hoisted(() =>
    vi.fn<
        (
            onReady: (client: {
                addEventProcessor: (processor: Processor) => void;
            }) => void,
        ) => Promise<void>
    >(() => Promise.resolve()),
);

vi.mock('~/lib/observability/browser-reports', () => ({
    reportRouterTransition: vi.fn(),
    startBrowserReports,
}));

function refusedAmount(): unknown {
    try {
        return parseUsdCents('1234 for noor');
    } catch (error) {
        return error;
    }
}

describe('an error of a private tool', () => {
    it.each([
        '/profile/prop-calculator',
        '/nl/profiel/krachttraining',
        '/[locale]/(dashboard)/profile/lifting',
        '/api/accounting/run',
    ])('says no amount at %s', (address) => {
        const error = refusedAmount();
        expect(String(error)).toContain('1234');
        hideFiguresAt(error, address);
        expect(holdsData(error)).toBe(true);
    });

    it('keeps the words of a mistake in our code, unless it wraps another', () => {
        const mistake = new TypeError('undefined is not a function');
        const wrapping = new TypeError('Failed', { cause: refusedAmount() });
        for (const error of [mistake, wrapping]) {
            hideFiguresAt(error, '/profile');
        }

        expect(holdsData(mistake)).toBe(false);
        expect(holdsData(wrapping)).toBe(true);
    });

    it('never touches a field the error has already', () => {
        const error = Object.assign(new Error('Failed'), { detail: 'own' });
        hideFiguresAt(error, '/profile');
        expect(error.detail).toBe('own');
    });
});

it('leaves an error of a public page as it is', () => {
    const error = new Error('Failed');
    hideFiguresAt(error, '/contact');
    hideFiguresAt(error, '/profiles');
    expect(holdsData(error)).toBe(false);
});

describe('the browser', () => {
    const processors: Processor[] = [];

    beforeEach(async () => {
        vi.resetModules();
        processors.length = 0;
        await import('~/instrumentation-client');
        startBrowserReports.mock.calls.at(-1)?.[0]({
            addEventProcessor: (processor) => processors.push(processor),
        });
    });

    it.each([
        ['/profile/lifting', true],
        ['/contact', false],
    ])('at %s hides the words before a report: %s', (pathname, isHidden) => {
        vi.stubGlobal('window', { location: { pathname } });
        const error = refusedAmount();
        const report = {};
        for (const process of processors) {
            expect(process(report, { originalException: error })).toBe(report);
        }
        vi.unstubAllGlobals();

        expect(processors).toHaveLength(1);
        expect(holdsData(error)).toBe(isHidden);
    });
});
