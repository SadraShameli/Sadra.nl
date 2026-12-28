'use client';

import { createContext, type ReactNode, use, useState } from 'react';

import type { LastFigures } from '~/app/[locale]/(dashboard)/profile/prop-calculator/accounts/_components/advice/lastFigures';
import { LoadingStatus } from '~/components/LoadingStatus';
import { useIsPagePending } from '~/components/PendingPage';
import { Spinner } from '~/components/ui/spinner';
import { useText } from '~/lib/i18n/useText';

const SECONDS_PER_MINUTE = 60;

export interface FiguresRunState {
    readonly hasFailed: boolean;
    readonly isRunning: boolean;
    readonly last: null | Pick<LastFigures<unknown>, 'savedAt' | 'seconds'>;
}

const FiguresRunContext = createContext<FiguresRunState>({
    hasFailed: false,
    isRunning: false,
    last: null,
});

export function FiguresRunProvider({
    children,
    state,
}: {
    readonly children: ReactNode;
    readonly state: FiguresRunState;
}) {
    const { t } = useText('propOverview');
    const [hasRun, setHasRun] = useState(state.isRunning);
    if (state.isRunning && !hasRun) setHasRun(true);
    const isReady = hasRun && !state.isRunning && !state.hasFailed;
    return (
        <FiguresRunContext value={state}>
            <p className="sr-only" role="status">
                {isReady && t('figures.ready')}
            </p>
            {children}
        </FiguresRunContext>
    );
}

export function FiguresState() {
    const isPending = useIsPagePending();
    const { hasFailed, isRunning, last } = use(FiguresRunContext);
    const { format, t } = useText('propOverview');
    const isBusy = isPending || isRunning;
    const updating =
        last === null
            ? null
            : t('figures.again', {
                  date: format.dateTime(new Date(last.savedAt)),
              });
    return (
        <span className="flex min-h-5 items-start gap-2">
            {isBusy && (
                <>
                    <LoadingStatus>
                        {updating ?? t('figures.first')}
                    </LoadingStatus>
                    <Spinner aria-hidden className="mt-0.5 size-4 shrink-0" />
                </>
            )}
            {isBusy && last !== null ? (
                <span>
                    {updating}{' '}
                    <span className="max-md:sr-only">
                        {t('figures.duration', {
                            minutes: Math.max(
                                1,
                                Math.ceil(last.seconds / SECONDS_PER_MINUTE),
                            ),
                        })}
                    </span>
                </span>
            ) : (
                (isBusy || !hasFailed) && (
                    <span>{t(isBusy ? 'figures.first' : 'figures.ready')}</span>
                )
            )}
        </span>
    );
}
