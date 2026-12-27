'use client';

import { useEffect } from 'react';

export interface ShownSession {
    readonly refreshAt: null | number;
    readonly userId: null | string;
}

export function useSessionCheck({ refreshAt, userId }: ShownSession): void {
    useEffect(() => {
        const lifetime = new AbortController();
        const { signal } = lifetime;
        let revision = 0;
        const check = async () => {
            if (document.visibilityState !== 'visible') return;
            const request = ++revision;
            const { authClient } = await import('./client');
            const { data, error } = await authClient.getSession();
            if (
                !signal.aborted &&
                request === revision &&
                !error &&
                (data?.user.id ?? null) !== userId
            )
                reloadWithoutAsking();
        };
        const checkNow = () => {
            void check();
        };
        if (refreshAt !== null && Date.now() >= refreshAt) checkNow();
        document.addEventListener('visibilitychange', checkNow, { signal });
        if (userId !== null)
            window.addEventListener('popstate', checkNow, { signal });
        window.addEventListener(
            'pageshow',
            ({ persisted }) => {
                if (persisted) checkNow();
            },
            { signal },
        );
        return () => lifetime.abort();
    }, [refreshAt, userId]);
}

function reloadWithoutAsking(): void {
    document.documentElement.hidden = true;
    window.addEventListener(
        'beforeunload',
        (event) => event.stopImmediatePropagation(),
        { capture: true },
    );
    window.location.reload();
}
