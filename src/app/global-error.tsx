'use client';

import '~/styles/styles.css';
import '~/styles/site.css';
import { lazy, Suspense, useSyncExternalStore } from 'react';

import { AnimatedPageTitle } from '~/components/AnimatedPageTitle';
import type { GlobalErrorScreenProperties } from '~/components/GlobalErrorScreen';
import { PressesReady } from '~/components/PressesReady';
import type { SectionErrorProperties } from '~/components/SectionError';
import { Button } from '~/components/ui/button';
import { useReportedError } from '~/components/useReportedError';
import { useTryAgain } from '~/components/useTryAgain';
import { geist, geistMono } from '~/fonts';
import { documentLocale } from '~/lib/i18n/documentLocale';
import { DEFAULT_LOCALE, Locale } from '~/lib/i18n/Locale';
import { lastErrorText } from '~/lib/i18n/messages/en/lastError';
import { dutchLastErrorText } from '~/lib/i18n/messages/nl/lastError';
import { cn } from '~/lib/utilities';

const LAST_ERROR_TEXTS = {
    [Locale.Dutch]: dutchLastErrorText,
    [Locale.English]: lastErrorText,
} as const satisfies Readonly<Record<Locale, unknown>>;

const GlobalErrorScreen = lazy(async () => {
    try {
        return await import('~/components/GlobalErrorScreen');
    } catch {
        return { default: PlainErrorScreen };
    }
});

export default function GlobalError({ error, retry }: SectionErrorProperties) {
    const locale = useSyncExternalStore(
        subscribeNever,
        documentLocale,
        defaultLocale,
    );
    const errorNumber = useReportedError(error);
    return (
        <html
            className={cn('antialiased', geist.variable, geistMono.variable)}
            lang={locale}
            suppressHydrationWarning
        >
            <body
                className={cn(
                    'app-global-error',
                    'flex min-h-screen flex-col bg-background text-foreground',
                )}
            >
                <Suspense fallback={null}>
                    <GlobalErrorScreen
                        errorNumber={errorNumber}
                        locale={locale}
                        retry={retry}
                    />
                </Suspense>
                <PressesReady />
            </body>
        </html>
    );
}

function defaultLocale(): Locale {
    return DEFAULT_LOCALE;
}

function PlainErrorScreen({
    errorNumber,
    locale,
}: GlobalErrorScreenProperties) {
    const text = LAST_ERROR_TEXTS[locale];
    const { isWaiting, tryAgain } = useTryAgain(() => window.location.reload());
    return (
        <main className="m-auto flex flex-col items-center gap-6 p-6">
            <AnimatedPageTitle
                className="type-display-page"
                heading={text.heading}
            />
            {errorNumber === null ? null : (
                <p className="text-sm text-ink-muted">
                    {text.number.replace('{number}', errorNumber)}
                </p>
            )}
            <Button onClick={tryAgain} type="button">
                {isWaiting ? text.waitForConnection : text.tryAgain}
            </Button>
        </main>
    );
}

function subscribeNever(): () => void {
    return unsubscribeNothing;
}

function unsubscribeNothing(): void {
    return;
}
