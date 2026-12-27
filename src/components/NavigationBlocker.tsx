'use client';

import { useTranslations } from 'next-intl';
import {
    type ComponentType,
    createContext,
    type Dispatch,
    lazy,
    type ReactNode,
    type SetStateAction,
    Suspense,
    useContext,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import type { AppHref, AppRoute } from '~/lib/i18n/AppRoute';

import { isPageCovered } from '~/lib/auth/pageCover';
import { Link, type LinkProperties, useRouter } from '~/lib/i18n/navigation';
import { parseSameOriginRoute } from '~/lib/site/routes';

import type { LeaveDialogProperties } from './LeaveDialog';

import { targetOf } from './pageLeave';
import { discardShownVisit } from './pageVisit';

const LeaveDialog = lazy(async (): Promise<LoadedLeaveDialog> => {
    try {
        return await import('./LeaveDialog');
    } catch {
        return { default: BrowserLeaveDialog };
    }
});

interface Leave {
    readonly destination?: AppRoute;
    readonly isLeavingSite?: boolean;
    readonly run?: () => void;
}

interface LoadedLeaveDialog {
    readonly default: ComponentType<LeaveDialogProperties>;
}

interface NavigationBlockerState {
    readonly askToLeave: (leave: Leave) => void;
    readonly isBlocked: boolean;
    readonly setUnsavedCount: Dispatch<SetStateAction<number>>;
    readonly stayOnSite: () => void;
}

export class NavigationBlockerMissingError extends Error {
    constructor() {
        super('Navigation blocker used outside a NavigationBlockerProvider');
        this.name = 'NavigationBlockerMissingError';
    }
}

const NavigationBlockerContext = createContext<NavigationBlockerState | null>(
    null,
);

export function BlockableLink({
    href,
    onNavigate,
    ...properties
}: LinkProperties) {
    const blocker = useContext(NavigationBlockerContext);
    return (
        <Link
            {...properties}
            href={href}
            onNavigate={(event) => {
                if (blocker?.isBlocked === true) {
                    event.preventDefault();
                    blocker.askToLeave({ destination: routeOf(href) });
                    return;
                }
                onNavigate?.(event);
            }}
        />
    );
}

export function NavigationBlockerProvider({
    children,
}: {
    readonly children: ReactNode;
}) {
    const router = useRouter();
    const [unsavedCount, setUnsavedCount] = useState(0);
    const isBlocked = unsavedCount > 0;
    const [hasBeenBlocked, setHasBeenBlocked] = useState(false);
    if (isBlocked && !hasBeenBlocked) setHasBeenBlocked(true);
    const [leave, askToLeave] = useState<Leave | null>(null);
    const isLeavingSite = useRef(false);
    useEffect(() => {
        if (!isBlocked) return undefined;
        const warnBeforeUnload = (event: BeforeUnloadEvent) => {
            if (!isLeavingSite.current) event.preventDefault();
        };
        window.addEventListener('beforeunload', warnBeforeUnload);
        const releaseHistory = holdHistoryTraversal(askToLeave);
        return () => {
            releaseHistory();
            window.removeEventListener('beforeunload', warnBeforeUnload);
        };
    }, [isBlocked]);
    return (
        <NavigationBlockerContext
            value={{
                askToLeave,
                isBlocked,
                setUnsavedCount,
                stayOnSite: () => {
                    isLeavingSite.current = false;
                },
            }}
        >
            {children}
            {hasBeenBlocked ? (
                <Suspense fallback={null}>
                    <LeaveDialog
                        isOpen={leave !== null}
                        onLeave={() => {
                            discardShownVisit();
                            isLeavingSite.current =
                                leave?.isLeavingSite === true;
                            leave?.run?.();
                            if (leave?.destination !== undefined) {
                                router.push(leave.destination);
                            }
                        }}
                        onStay={() => askToLeave(null)}
                    />
                </Suspense>
            ) : null}
        </NavigationBlockerContext>
    );
}

export function useAskBeforeLeavingSite(): {
    readonly ask: (run: () => void) => void;
    readonly stay: () => void;
} {
    const { askToLeave, isBlocked, stayOnSite } = useNavigationBlocker();
    return {
        ask: (run) => {
            if (isBlocked) askToLeave({ isLeavingSite: true, run });
            else run();
        },
        stay: stayOnSite,
    };
}

export function useAskBeforeLosingChanges(): (run: () => void) => void {
    const { askToLeave, isBlocked } = useNavigationBlocker();
    return (run) => {
        if (isBlocked) askToLeave({ run });
        else run();
    };
}

export function useBlockNavigationWhile(isUnsaved: boolean): void {
    useNavigationBlocker();
    useHoldUnsaved(isUnsaved);
}

export function useHasUnsavedChanges(): boolean {
    return useContext(NavigationBlockerContext)?.isBlocked ?? false;
}

export function useHoldUnsaved(isUnsaved: boolean): void {
    const setUnsavedCount = useContext(
        NavigationBlockerContext,
    )?.setUnsavedCount;
    useEffect(() => {
        if (!isUnsaved || setUnsavedCount === undefined) return undefined;
        setUnsavedCount((count) => count + 1);
        return () => setUnsavedCount((count) => count - 1);
    }, [isUnsaved, setUnsavedCount]);
}

function BrowserLeaveDialog({
    isOpen,
    onLeave,
    onStay,
}: LeaveDialogProperties) {
    const t = useTranslations('common.navigationBlocker');
    const ask = useEffectEvent(() => {
        if (window.confirm(t('description'))) onLeave();
        onStay();
    });
    useEffect(() => {
        if (isOpen) ask();
    }, [isOpen]);
    return null;
}

function holdHistoryTraversal(askToLeave: (leave: Leave) => void): () => void {
    if (!('navigation' in window)) return () => undefined;
    const { navigation } = window;
    let isConfirmed = false;
    const releaseAfter = async ({ finished }: NavigationResult) => {
        await Promise.allSettled([finished]);
        isConfirmed = false;
    };
    const hold = (event: NavigateEvent) => {
        if (
            isConfirmed ||
            event.navigationType !== 'traverse' ||
            event.hashChange ||
            !event.cancelable
        )
            return;
        event.preventDefault();
        if (isPageCovered()) return;
        const { key } = event.destination;
        askToLeave({
            run: () => {
                isConfirmed = true;
                void releaseAfter(navigation.traverseTo(key));
            },
        });
    };
    navigation.addEventListener('navigate', hold);
    return () => navigation.removeEventListener('navigate', hold);
}

function routeOf(href: AppHref): AppRoute {
    const target = targetOf(href);
    return parseSameOriginRoute(
        `${target.pathname}${target.search}${target.hash}`,
    );
}

function useNavigationBlocker(): NavigationBlockerState {
    const state = useContext(NavigationBlockerContext);
    if (!state) throw new NavigationBlockerMissingError();
    return state;
}
