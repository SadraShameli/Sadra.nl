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
import { nameVisitor } from '~/lib/observability/browser-reports';

import { endedLogin, letGoOfEndedLogin } from './endedLogin';
import {
    isSomebodyElseKnown,
    onOtherTabPerson,
    rememberPerson,
} from './lastPerson';
import { coverPage, isPageCovered, uncoverPage } from './pageCover';
import { contentOwner, type PageOwner, setPageOwner } from './pageOwner';
import { onRefusedLogin } from './refusedLogin';

const COVER_AFTER_MS = 100;
const GIVE_UP_AFTER_MS = 5000;
const ASK_AGAIN_AFTER_MS = 5000;

export interface ShownSession {
    readonly refreshAt: null | number;
    readonly userId: null | string;
}

export function discardPage(): void {
    forgetTyped();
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
        nameVisitor(owner);
        return () => {
            setPageOwner(null);
            nameVisitor(null);
        };
    }, [owner]);
    useLayoutEffect(() => letGoOfEndedLogin, []);
    useLayoutEffect(() => {
        const lifetime = new AbortController();
        const { signal } = lifetime;
        let isChecking = false;
        let isLeaving = false;
        let wasRefused = false;
        let declinedFor: null | PageOwner;
        let cover: number | undefined;
        let givingUp: number | undefined;
        let askingAgain: number | undefined;
        const uncover = () => {
            window.clearTimeout(cover);
            if (!isLeaving && !endedLogin.get()) uncoverPage();
        };
        const finish = (showOrCover: () => void) => {
            isChecking = false;
            if (wasRefused) void check();
            else showOrCover();
        };
        const giveUp = () =>
            finish(() => {
                if (!isPersonal || !isSomebodyElseKnown(owner)) {
                    uncover();
                    return;
                }
                window.clearTimeout(cover);
                coverPage();
                if (endedLogin.get()) return;
                window.clearTimeout(askingAgain);
                askingAgain = window.setTimeout(
                    () => void check(),
                    ASK_AGAIN_AFTER_MS,
                );
            });
        const leave = (currentUserId: null | string) => {
            if (!isPersonal) {
                isChecking = false;
                if (currentUserId === declinedFor) return;
                declinedFor = currentUserId;
                window.location.reload();
                return;
            }
            if (isLeaving) return;
            isLeaving = true;
            window.clearTimeout(cover);
            coverPage();
            if (currentUserId === null) discardPage();
            else openForSomebodyElse();
        };
        const settle = (currentUserId: null | string) => {
            const isKept =
                isPersonal &&
                currentUserId === null &&
                (endedLogin.get() || hasUnsavedText());
            if (currentUserId === owner) {
                declinedFor = undefined;
                endedLogin.set(false);
                finish(uncover);
            } else if (isKept) {
                isChecking = false;
                window.clearTimeout(cover);
                coverPage();
                endedLogin.set(true);
            } else leave(currentUserId);
        };
        const check = async () => {
            if (isChecking || document.visibilityState !== 'visible') return;
            isChecking = true;
            wasRefused = false;
            givingUp = window.setTimeout(giveUp, GIVE_UP_AFTER_MS);
            const currentUserId = await readUserId();
            window.clearTimeout(givingUp);
            if (signal.aborted && isPrivate) return;
            if (currentUserId === undefined) {
                giveUp();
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
        const isLeftFor = (shownUserId: null | PageOwner) => {
            const shown = shownUserId ?? owner;
            if (!isPrivate || shown === owner) return false;
            leave(shown);
            return true;
        };
        const isShownAgain = wasLeft.current;
        wasLeft.current = false;
        if (!isLeftFor(userId) && !isLeftFor(contentOwner.get())) {
            if ((isPrivate && isShownAgain) || userId !== owner)
                checkEarlierPage();
            else {
                if (!isShownAgain) rememberPerson(userId);
                if (refreshAt !== null && Date.now() >= refreshAt) void check();
            }
        }
        const ignoreContent = contentOwner.subscribe(isLeftFor);
        document.addEventListener('visibilitychange', checkOnReturn, {
            signal,
        });
        if (owner !== null) {
            window.addEventListener('focus', checkOnReturn, { signal });
            window.addEventListener('popstate', checkEarlierPage, { signal });
        }
        if (isPersonal) {
            onRefusedLogin(() => {
                if (endedLogin.get()) return;
                if (isChecking) wasRefused = true;
                else void check();
            }, signal);
            window.addEventListener(
                'online',
                () => {
                    if (isPageCovered() && !endedLogin.get()) void check();
                },
                { signal },
            );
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
            window.clearTimeout(askingAgain);
            uncover();
        };
    }, [isPersonal, isPrivate, owner, refreshAt, userId]);
    return useSyncExternalStore(subscribeToEnd, hasLoginEnded, hasNotEnded);
}

function forgetTyped(): void {
    forgetLastToolQuery();
    window.addEventListener('beforeunload', silence, {
        capture: true,
        once: true,
    });
}

function hasLoginEnded(): boolean {
    return endedLogin.get();
}

function hasNotEnded(): false {
    return false;
}

function openForSomebodyElse(): void {
    forgetTyped();
    window.location.replace(window.location.pathname);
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
