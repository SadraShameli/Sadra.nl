import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
    captureException: vi.fn(),
    captureRouterTransitionStart: vi.fn(),
    init: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => sdk);

const page = { readyState: 'loading' };

function reports() {
    return import('~/lib/observability/browserReports');
}

beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://key@o1.example.test/1');
    page.readyState = 'loading';
    vi.spyOn(document, 'readyState', 'get').mockImplementation(
        () => page.readyState as DocumentReadyState,
    );
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.clearAllMocks();
});

it('leaves the reports out of the way until the page has loaded', async () => {
    const { startBrowserReports } = await reports();
    const started = startBrowserReports();
    await vi.dynamicImportSettled();
    expect(sdk.init).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('load'));
    await started;
    expect(sdk.init).toHaveBeenCalledOnce();
    expect(sdk.captureException).not.toHaveBeenCalled();
});

it('reports a failure from before the page has loaded, once', async () => {
    const { startBrowserReports } = await reports();
    const started = startBrowserReports();
    const error = new Error('too early');
    window.dispatchEvent(new ErrorEvent('error', { error }));
    await started;
    window.dispatchEvent(new ErrorEvent('error', { error }));

    expect(sdk.captureException).toHaveBeenCalledExactlyOnceWith(error, {
        mechanism: {
            handled: false,
            type: 'auto.browser.global_handlers.onerror',
        },
    });
});

it('sends what it kept once the reports can load after all', async () => {
    vi.spyOn(console, 'warn').mockImplementation(vi.fn());
    sdk.init.mockImplementationOnce(() => {
        throw new Error('the file is gone');
    });
    const { reportError, startBrowserReports } = await reports();
    void startBrowserReports();
    const [first, second] = [new Error('first'), new Error('second')];
    reportError(first);
    await vi.waitFor(() => {
        expect(console.warn).toHaveBeenCalled();
    });
    expect(sdk.captureException).not.toHaveBeenCalled();

    vi.resetModules();
    reportError(second);
    await vi.waitFor(() => {
        expect(sdk.captureException.mock.calls).toEqual([[first], [second]]);
    });
});

it('loads the reports for an error that a page caught itself', async () => {
    const { reportError } = await reports();
    const error = new Error('caught');
    reportError(error);
    await vi.waitFor(() => {
        expect(sdk.captureException).toHaveBeenCalledExactlyOnceWith(error);
    });
});

it('loads nothing without an address to report to', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    page.readyState = 'complete';
    const { reportError, startBrowserReports } = await reports();
    reportError(new Error('unreported'));
    await startBrowserReports();
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.captureException).not.toHaveBeenCalled();
});
