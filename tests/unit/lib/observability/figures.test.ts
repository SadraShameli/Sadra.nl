import { afterEach, describe, expect, it, vi } from 'vitest';

import { hideFiguresAt } from '~/lib/observability/figures';
import { codeOf, holdsData } from '~/lib/observability/scrub';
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
        'accounting.finish',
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

    it.each([
        'number 950 is not iterable',
        "Cannot use 'in' operator to search for 'a' in Noor",
    ])('says nothing when the engine repeats a value: %s', (words) => {
        const mistake = new TypeError(words);
        hideFiguresAt(mistake, '/profile');
        expect(holdsData(mistake)).toBe(true);
    });

    it('keeps the number of an error of React, without its words', () => {
        const error = new Error(
            'Minified React error #418; visit https://react.dev/errors/418?args[]=950',
        );
        hideFiguresAt(error, '/profile');
        expect(codeOf(error)).toBe('REACT_418');
        expect(holdsData(error)).toBe(true);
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
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    async function openAt(pathname: string) {
        vi.resetModules();
        const location = { pathname };
        vi.stubGlobal('window', { addEventListener: vi.fn(), location });
        const { onRouterTransitionStart } =
            await import('~/instrumentation-client');
        const processors: Processor[] = [];
        startBrowserReports.mock.calls.at(-1)?.[0]({
            addEventProcessor: (processor) => processors.push(processor),
        });
        return {
            goTo: async (address: string) => {
                await onRouterTransitionStart(address, 'push');
                location.pathname = address.split('?')[0] ?? address;
            },
            report: (thrown: unknown) => {
                const report = {
                    exception: { values: [{ type: 'Error', value: '950' }] },
                    message: '950',
                };
                for (const process of processors) {
                    process(report, { originalException: thrown });
                }
                return JSON.stringify(report);
            },
        };
    }

    it.each([
        ['/profile/lifting', true],
        ['/contact', false],
    ])('at %s hides the words before a report: %s', async (at, isHidden) => {
        const error = refusedAmount();
        (await openAt(at)).report(error);
        expect(holdsData(error)).toBe(isHidden);
    });

    it.each([undefined, 'got 950', { amount: 950 }])(
        'takes the words off a report about %j, which is no error',
        async (thrown) => {
            expect((await openAt('/profile')).report(thrown)).not.toContain(
                '950',
            );
            expect((await openAt('/contact')).report(thrown)).toContain('950');
        },
    );

    it.each(['/nl/profiel/krachttraining', '/profile?view=week'])(
        'hides them after a visit to %s too, when the report leaves late',
        async (address) => {
            const { goTo, report } = await openAt('/');
            await goTo(address);
            await goTo('/contact');
            const error = refusedAmount();
            report(error);
            expect(holdsData(error)).toBe(true);
        },
    );
});
