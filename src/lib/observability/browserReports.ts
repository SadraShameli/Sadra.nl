enum UncaughtType {
    Error = 'auto.browser.global_handlers.onerror',
    Rejection = 'auto.browser.global_handlers.onunhandledrejection',
}

import type * as browserSentry from './browserSentry';

type BrowserSentry = typeof browserSentry;

interface MissedFailure {
    readonly thrown: unknown;
    readonly type: UncaughtType;
}

const QUIET_WITHIN_MS = 3000;

const sentry: { loading: null | Promise<BrowserSentry> } = { loading: null };

export function reportError(error: unknown): void {
    void withSentry(({ captureException }) => captureException(error));
}

export function reportRouterTransition(
    ...transition: Parameters<BrowserSentry['captureRouterTransitionStart']>
): void {
    void withSentry(({ captureRouterTransitionStart }) =>
        captureRouterTransitionStart(...transition),
    );
}

export async function startBrowserReports(): Promise<void> {
    const missed: MissedFailure[] = [];
    const listening = new AbortController();
    const { signal } = listening;
    const firstFailure = new Promise<void>((resolve) => {
        const miss = (failure: MissedFailure) => {
            missed.push(failure);
            resolve();
        };
        window.addEventListener(
            'error',
            ({ error, message }: ErrorEvent) =>
                miss({ thrown: error ?? message, type: UncaughtType.Error }),
            { signal },
        );
        window.addEventListener(
            'unhandledrejection',
            ({ reason }) =>
                miss({ thrown: reason, type: UncaughtType.Rejection }),
            { signal },
        );
    });
    await Promise.race([firstFailure, quietPage()]);
    await withSentry(({ captureException }) => {
        listening.abort();
        for (const { thrown, type } of missed)
            captureException(thrown, { mechanism: { handled: false, type } });
    });
}

function loadSentry(): Promise<BrowserSentry> {
    return (sentry.loading ??= import('./browserSentry'));
}

async function quietPage(): Promise<void> {
    if (document.readyState !== 'complete')
        await new Promise((resolve) => {
            window.addEventListener('load', resolve, { once: true });
        });
    await new Promise((resolve) => {
        if ('requestIdleCallback' in window)
            requestIdleCallback(resolve, { timeout: QUIET_WITHIN_MS });
        else setTimeout(resolve, 0);
    });
}

async function withSentry(use: (sdk: BrowserSentry) => unknown): Promise<void> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
    try {
        use(await loadSentry());
    } catch (error) {
        sentry.loading = null;
        console.warn('The error reports could not load:', error);
    }
}
