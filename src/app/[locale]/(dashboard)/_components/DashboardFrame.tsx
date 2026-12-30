'use client';

import { type ReactNode, useState, useSyncExternalStore } from 'react';

import { MAIN_CONTENT_ID } from '~/app/[locale]/(app)/_components/mainContent';
import { useCoverAtmosphere } from '~/components/atmosphere/atmosphereCover';
import { showFocused } from '~/components/ui/show-focused';
import { SidebarInset, SidebarProvider } from '~/components/ui/sidebar';
import { useDoesMediaMatch } from '~/components/useDoesMediaMatch';
import { useIsClient } from '~/components/useIsClient';
import { PageMark, usePageMark } from '~/components/usePageMark';
import { localStorageOrNull } from '~/lib/browserStorage';
import { cn } from '~/lib/utilities';

const SIDEBAR_STORAGE_KEY = 'dashboard-sidebar';

const NARROW_QUERY = '(width < 1200px)';

export const FOLDED_BEFORE_START_CLASS =
    'max-[1200px]:in-data-[starting=true]:hidden';

const MARK_PAGE = `document.documentElement.dataset.${PageMark.Dashboard}='true'`;

enum SidebarPreference {
    Collapsed = 'collapsed',
    Expanded = 'expanded',
}

export function DashboardFrame({
    children,
    header,
    sidebar,
}: {
    readonly children: ReactNode;
    readonly header: ReactNode;
    readonly sidebar: ReactNode;
}) {
    useCoverAtmosphere();
    usePageMark(PageMark.Dashboard);
    const stored = useSyncExternalStore(
        subscribeToNothing,
        storedPreference,
        noPreference,
    );
    const isStarting = !useIsClient();
    const isNarrow = useDoesMediaMatch(NARROW_QUERY);
    const [choice, setChoice] = useState<boolean | null>(null);
    return (
        <SidebarProvider
            className={cn(
                'app-dashboard min-w-0 bg-sidebar text-sm lg:h-dvh lg:overflow-hidden print:block print:h-auto! print:overflow-visible!',
                isStarting &&
                    'max-[1200px]:[--sidebar-width:var(--sidebar-width-icon)]!',
            )}
            data-starting={isStarting}
            onOpenChange={(isOpen) => {
                setChoice(isOpen);
                localStorageOrNull()?.setItem(
                    SIDEBAR_STORAGE_KEY,
                    isOpen
                        ? SidebarPreference.Expanded
                        : SidebarPreference.Collapsed,
                );
            }}
            open={choice ?? stored ?? !isNarrow}
        >
            {isStarting && (
                <script dangerouslySetInnerHTML={{ __html: MARK_PAGE }} />
            )}
            {sidebar}
            <div className="@container/workspace flex min-h-0 min-w-0 flex-1 flex-col bg-ground lg:my-2 lg:mr-2 lg:overflow-hidden lg:rounded-xl lg:border lg:border-line print:m-0 print:overflow-visible! print:border-0">
                {header}
                <SidebarInset
                    className="min-h-0 min-w-0 bg-ground px-4 pt-5 outline-none [--bars-above:3.5rem] md:px-8 md:pt-7 lg:scroll-py-6 lg:[scrollbar-gutter:stable] lg:overflow-y-auto lg:p-0 lg:[--bars-above:0px] print:block print:overflow-visible! print:p-0!"
                    id={MAIN_CONTENT_ID}
                    onFocus={showFocused}
                    tabIndex={-1}
                >
                    <div className="contents lg:block lg:shrink-0 lg:overflow-x-clip lg:pt-7 lg:pl-8 print:contents!">
                        <div className="w-full min-w-0 shrink-0 pb-10 has-data-[slot=save-bar]:pb-0 lg:w-[calc(100cqi-4rem)] print:pb-0!">
                            {children}
                        </div>
                    </div>
                </SidebarInset>
            </div>
        </SidebarProvider>
    );
}

function noPreference(): null {
    return null;
}

function stopNothing(): void {
    return;
}

function storedPreference(): boolean | null {
    const stored = localStorageOrNull()?.getItem(SIDEBAR_STORAGE_KEY);
    if (stored === SidebarPreference.Collapsed.valueOf()) return false;
    return stored === SidebarPreference.Expanded.valueOf() ? true : null;
}

function subscribeToNothing(): () => void {
    return stopNothing;
}
