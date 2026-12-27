'use client';

import { useTranslations } from 'next-intl';
import {
    type ComponentType,
    createContext,
    lazy,
    type ReactNode,
    type RefObject,
    Suspense,
    useContext,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import type { AppHref, AppRoute } from '~/lib/i18n/AppRoute';

import { splitLocale } from '~/lib/i18n/localePath';
import { Link, type LinkProperties, useRouter } from '~/lib/i18n/navigation';
import { parseSameOriginRoute } from '~/lib/site/routes';

import type { LeaveDialogProperties } from './LeaveDialog';

import { pageLeave } from './pageLeave';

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
    readonly isLeavingSite: RefObject<boolean>;
    readonly setIsBlocked: (isBlocked: boolean) => void;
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
                pageLeave.set(isOtherPage(targetOf(href)));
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
    const [isBlocked, setIsBlocked] = useState(false);
    const [hasBeenBlocked, setHasBeenBlocked] = useState(false);
    if (isBlocked && !hasBeenBlocked) setHasBeenBlocked(true);
    const [leave, askToLeave] = useState<Leave | null>(null);
    const isLeavingSite = useRef(false);
    return (
        <NavigationBlockerContext
            value={{
                askToLeave,
                isBlocked,
                isLeavingSite,
                setIsBlocked,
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
    const { askToLeave, isLeavingSite, setIsBlocked } = useNavigationBlocker();

    useEffect(() => {
        setIsBlocked(isUnsaved);
        if (!isUnsaved) return;
        const warnBeforeUnload = (event: BeforeUnloadEvent) => {
            if (!isLeavingSite.current) event.preventDefault();
        };
        window.addEventListener('beforeunload', warnBeforeUnload);
        const releaseHistory = holdHistoryTraversal(askToLeave);
        return () => {
            releaseHistory();
            window.removeEventListener('beforeunload', warnBeforeUnload);
            setIsBlocked(false);
        };
    }, [askToLeave, isLeavingSite, isUnsaved, setIsBlocked]);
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

function isOtherPage({ pathname, search }: URL): boolean {
    return (
        pathname !== splitLocale(window.location.pathname).pathname ||
        search !== window.location.search
    );
}

function routeOf(href: AppHref): AppRoute {
    const target = targetOf(href);
    return parseSameOriginRoute(
        `${target.pathname}${target.search}${target.hash}`,
    );
}

function targetOf(href: AppHref): URL {
    const { hash, origin, search } = window.location;
    const here = new URL(
        `${splitLocale(window.location.pathname).pathname}${search}${hash}`,
        origin,
    );
    if (typeof href === 'string') return new URL(href, here);
    const target = new URL(href.pathname ?? here.pathname, here);
    target.search = href.search ?? '';
    target.hash = href.hash ?? '';
    return target;
}

function useNavigationBlocker(): NavigationBlockerState {
    const state = useContext(NavigationBlockerContext);
    if (!state) throw new NavigationBlockerMissingError();
    return state;
}
