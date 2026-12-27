'use client';

import {
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';

import { forgetLastToolQuery } from '~/lib/browserStorage';

import { endedLogin, letGoOfEndedLogin } from './endedLogin';
import {
    isSomebodyElseKnown,
    onOtherTabPerson,
    rememberPerson,
} from './lastPerson';
import { coverPage, uncoverPage } from './pageCover';
import { contentOwner, type PageOwner, setPageOwner } from './pageOwner';
import { onRefusedLogin } from './refusedLogin';

const COVER_AFTER_MS = 100;
const GIVE_UP_AFTER_MS = 5000;

export interface ShownSession {
    readonly refreshAt: null | number;
    readonly userId: null | string;
}

export function discardPage(): void {
    forgetLastToolQuery();
    window.addEventListener('beforeunload', silence, {
        capture: true,
        once: true,
    });
    window.location.reload();
}

export function useSessionCheck(
    { refreshAt, userId }: ShownSession,
    {
        isPrivate = false,
        isUnsaved = false,
    }: { readonly isPrivate?: boolean; readonly isUnsaved?: boolean } = {},
): boolean {
    const [firstUserId] = useState(userId);
    const owner = isPrivate ? firstUserId : userId;
    const isPersonal = isPrivate && owner !== null;
    const hasUnsavedText = useEffectEvent(() => isUnsaved);
    const wasLeft = useRef(false);
    useEffect(
        () => () => {
            wasLeft.current = true;
        },
        [],
    );
    useEffect(() => {
        setPageOwner(owner);
        return () => setPageOwner(null);
    }, [owner]);
    useLayoutEffect(() => letGoOfEndedLogin, []);
    useLayoutEffect(() => {
        const lifetime = new AbortController();
        const { signal } = lifetime;
        let isChecking = false;
        let isLeaving = false;
        let cover: number | undefined;
        let givingUp: number | undefined;
        const uncover = () => {
            window.clearTimeout(cover);
            if (!isLeaving && !endedLogin.get()) uncoverPage();
        };
        const release = () => {
            isChecking = false;
            uncover();
        };
        const leave = () => {
            if (isLeaving) return;
            isLeaving = true;
            if (!isPersonal) {
                window.location.reload();
                return;
            }
            window.clearTimeout(cover);
            coverPage();
            discardPage();
        };
        const settle = (currentUserId: null | string) => {
            const isKept =
                isPersonal &&
                currentUserId === null &&
                (endedLogin.get() || hasUnsavedText());
            if (currentUserId === owner) {
                endedLogin.set(false);
                release();
            } else if (isKept) {
                isChecking = false;
                window.clearTimeout(cover);
                coverPage();
                endedLogin.set(true);
            } else leave();
        };
        const check = async () => {
            if (isChecking || document.visibilityState !== 'visible') return;
            isChecking = true;
            givingUp = window.setTimeout(release, GIVE_UP_AFTER_MS);
            const currentUserId = await readUserId();
            window.clearTimeout(givingUp);
            if (signal.aborted && isPrivate) return;
            if (currentUserId === undefined) {
                release();
                return;
            }
            rememberPerson(currentUserId);
            settle(currentUserId);
        };
        const checkOnReturn = () => {
            if (isPersonal && isSomebodyElseKnown(owner)) coverPage();
            void check();
        };
        const checkEarlierPage = () => {
            if (isPersonal) {
                window.clearTimeout(cover);
                cover = window.setTimeout(coverPage, COVER_AFTER_MS);
            }
            checkOnReturn();
        };
        const isOfSomebodyElse = (shownUserId: null | PageOwner) =>
            isPrivate && (shownUserId ?? owner) !== owner;
        const isShownAgain = wasLeft.current;
        wasLeft.current = false;
        if (isOfSomebodyElse(userId) || isOfSomebodyElse(contentOwner.get()))
            leave();
        else if ((isPrivate && isShownAgain) || userId !== owner)
            checkEarlierPage();
        else {
            if (!isShownAgain) rememberPerson(userId);
            if (refreshAt !== null && Date.now() >= refreshAt) void check();
        }
        const ignoreContent = contentOwner.subscribe((contentUserId) => {
            if (isOfSomebodyElse(contentUserId)) leave();
        });
        document.addEventListener('visibilitychange', checkOnReturn, {
            signal,
        });
        if (owner !== null) {
            window.addEventListener('focus', checkOnReturn, { signal });
            window.addEventListener('popstate', checkEarlierPage, { signal });
        }
        if (isPersonal) {
            onRefusedLogin(() => {
                if (!endedLogin.get()) void check();
            }, signal);
            onOtherTabPerson(() => {
                if (endedLogin.get() || isSomebodyElseKnown(owner))
                    checkOnReturn();
            }, signal);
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
            ignoreContent();
            window.clearTimeout(givingUp);
            uncover();
        };
    }, [isPersonal, isPrivate, owner, refreshAt, userId]);
    return useSyncExternalStore(subscribeToEnd, hasLoginEnded, hasNotEnded);
}

function hasLoginEnded(): boolean {
    return endedLogin.get();
}

function hasNotEnded(): false {
    return false;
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

function silence(event: Event): void {
    event.stopImmediatePropagation();
}

function subscribeToEnd(onChange: () => void): () => void {
    return endedLogin.subscribe(onChange);
}
