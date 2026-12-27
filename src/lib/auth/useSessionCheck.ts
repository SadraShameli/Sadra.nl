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
        let isChecking = false;
        const check = async () => {
            if (isChecking || document.visibilityState !== 'visible') return;
            isChecking = true;
            try {
                const { authClient } = await import('./client');
                const { data, error } = await authClient.getSession();
                const shownNow = data?.user.id ?? null;
                if (!signal.aborted && !error && shownNow !== userId)
                    reloadWithoutAsking();
            } finally {
                isChecking = false;
            }
        };
        const checkNow = () => {
            void check();
        };
        if (refreshAt !== null && Date.now() >= refreshAt) checkNow();
        document.addEventListener('visibilitychange', checkNow, { signal });
        if (userId !== null) {
            window.addEventListener('focus', checkNow, { signal });
            window.addEventListener('popstate', checkNow, { signal });
        }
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
