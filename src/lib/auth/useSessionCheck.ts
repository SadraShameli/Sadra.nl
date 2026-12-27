'use client';

import { useEffect } from 'react';

const COVER_AFTER_MS = 100;

export interface ShownSession {
    readonly refreshAt: null | number;
    readonly userId: null | string;
}

export function useSessionCheck(
    { refreshAt, userId }: ShownSession,
    { isPrivate = false }: { readonly isPrivate?: boolean } = {},
): void {
    useEffect(() => {
        const lifetime = new AbortController();
        const { signal } = lifetime;
        let isChecking = false;
        let isLeaving = false;
        let cover: number | undefined;
        const uncover = () => {
            window.clearTimeout(cover);
            if (!isLeaving) document.body.style.removeProperty('visibility');
        };
        const check = async () => {
            if (isChecking || document.visibilityState !== 'visible') return;
            isChecking = true;
            try {
                const { authClient } = await import('./client');
                const { data, error } = await authClient.getSession();
                const currentUserId = data?.user.id ?? null;
                if (!signal.aborted && !error && currentUserId !== userId) {
                    isLeaving = true;
                    reloadWithoutAsking();
                }
            } finally {
                isChecking = false;
                uncover();
            }
        };
        const checkNow = () => {
            void check();
        };
        const checkEarlierPage = () => {
            if (isPrivate) {
                window.clearTimeout(cover);
                cover = window.setTimeout(() => {
                    document.body.style.visibility = 'hidden';
                }, COVER_AFTER_MS);
            }
            checkNow();
        };
        if (refreshAt !== null && Date.now() >= refreshAt) checkNow();
        document.addEventListener('visibilitychange', checkNow, { signal });
        if (userId !== null) {
            window.addEventListener('focus', checkNow, { signal });
            window.addEventListener('popstate', checkEarlierPage, { signal });
        }
        window.addEventListener(
            'pageshow',
            ({ persisted }) => {
                if (persisted) checkNow();
            },
            { signal },
        );
        return () => {
            lifetime.abort();
            uncover();
        };
    }, [isPrivate, refreshAt, userId]);
}

function reloadWithoutAsking(): void {
    document.body.style.visibility = 'hidden';
    window.addEventListener(
        'beforeunload',
        (event) => event.stopImmediatePropagation(),
        { capture: true },
    );
    window.location.reload();
}
