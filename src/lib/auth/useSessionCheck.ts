'use client';

import { useEffect, useRef } from 'react';

import { setPageOwner } from './pageOwner';

const COVER_AFTER_MS = 100;
const GIVE_UP_AFTER_MS = 5000;

export interface ShownSession {
    readonly refreshAt: null | number;
    readonly userId: null | string;
}

export function useSessionCheck(
    { refreshAt, userId }: ShownSession,
    { isPrivate = false }: { readonly isPrivate?: boolean } = {},
): void {
    const wasLeft = useRef(false);
    useEffect(
        () => () => {
            wasLeft.current = true;
        },
        [],
    );
    useEffect(() => {
        setPageOwner(userId);
        return () => setPageOwner(null);
    }, [userId]);
    useEffect(() => {
        const lifetime = new AbortController();
        const { signal } = lifetime;
        let isChecking = false;
        let isLeaving = false;
        let cover: number | undefined;
        let givingUp: number | undefined;
        const uncover = () => {
            window.clearTimeout(cover);
            if (!isLeaving) document.body.style.removeProperty('visibility');
        };
        const release = () => {
            isChecking = false;
            uncover();
        };
        const check = async () => {
            if (isChecking || document.visibilityState !== 'visible') return;
            isChecking = true;
            givingUp = window.setTimeout(release, GIVE_UP_AFTER_MS);
            const currentUserId = await readUserId();
            window.clearTimeout(givingUp);
            if (signal.aborted && isPrivate) return;
            if (currentUserId === undefined || currentUserId === userId) {
                release();
                return;
            }
            if (isPrivate) {
                isLeaving = true;
                document.body.style.visibility = 'hidden';
                leaveWithoutAsking();
            } else uncover();
            window.location.reload();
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
        const isShownAgain = isPrivate && wasLeft.current;
        wasLeft.current = false;
        if (isShownAgain) checkEarlierPage();
        else if (refreshAt !== null && Date.now() >= refreshAt) checkNow();
        document.addEventListener('visibilitychange', checkNow, { signal });
        if (userId !== null) {
            window.addEventListener('focus', checkNow, { signal });
            window.addEventListener('popstate', checkEarlierPage, { signal });
        }
        window.addEventListener(
            'pageshow',
            ({ persisted }) => {
                if (persisted) checkEarlierPage();
            },
            { signal },
        );
        return () => {
            lifetime.abort();
            window.clearTimeout(givingUp);
            uncover();
        };
    }, [isPrivate, refreshAt, userId]);
}

function leaveWithoutAsking(): void {
    window.addEventListener(
        'beforeunload',
        (event) => event.stopImmediatePropagation(),
        { capture: true },
    );
}

async function readUserId(): Promise<null | string | undefined> {
    try {
        const { authClient } = await import('./client');
        const { data, error } = await authClient.getSession();
        return error ? undefined : (data?.user.id ?? null);
    } catch {
        return undefined;
    }
}
