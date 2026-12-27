import type * as browserSentry from './browserSentry';

type BrowserSentry = typeof browserSentry;

enum UncaughtType {
    Error = 'auto.browser.global_handlers.onerror',
    Rejection = 'auto.browser.global_handlers.onunhandledrejection',
}

interface KeptError {
    readonly thrown: unknown;
    readonly type?: UncaughtType;
}

const MOST_KEPT = 20;
const QUIET_WITHIN_MS = 3000;

const kept: KeptError[] = [];
const listening = new AbortController();
const sentry: { loading: null | Promise<BrowserSentry> } = { loading: null };

export function reportError(error: unknown): void {
    report({ thrown: error });
}

export async function reportRouterTransition(
    ...transition: Parameters<BrowserSentry['captureRouterTransitionStart']>
): Promise<void> {
    const sdk = await sentryOrNull();
    sdk?.captureRouterTransitionStart(...transition);
    await sendKept();
}

export async function startBrowserReports(): Promise<void> {
    const { signal } = listening;
    window.addEventListener(
        'error',
        ({ error, message }: ErrorEvent) =>
            report({ thrown: error ?? message, type: UncaughtType.Error }),
        { signal },
    );
    window.addEventListener(
        'unhandledrejection',
        ({ reason }) =>
            report({ thrown: reason, type: UncaughtType.Rejection }),
        { signal },
    );
    window.addEventListener('online', () => void sendKept(), { signal });
    await quietPage();
    await sendKept();
}

async function openSentry(): Promise<BrowserSentry> {
    const sdk = await import('./browserSentry');
    listening.abort();
    return sdk;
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

function report(error: KeptError): void {
    if (kept.length < MOST_KEPT) kept.push(error);
    void sendKept();
}

async function sendKept(): Promise<void> {
    const sdk = await sentryOrNull();
    if (sdk === null) return;
    for (const { thrown, type } of kept.splice(0)) {
        if (type === undefined) sdk.captureException(thrown);
        else
            sdk.captureException(thrown, {
                mechanism: { handled: false, type },
            });
    }
}

async function sentryOrNull(): Promise<BrowserSentry | null> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return null;
    try {
        return await (sentry.loading ??= openSentry());
    } catch (error) {
        sentry.loading = null;
        console.warn('The error reports could not load:', error);
        return null;
    }
}
