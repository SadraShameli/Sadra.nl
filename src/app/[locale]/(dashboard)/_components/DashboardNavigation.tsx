'use client';

import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type ComponentProps,
    type ComponentType,
    Suspense,
    use,
    useEffect,
    useRef,
    useState,
} from 'react';

import { BlockableLink } from '~/components/NavigationBlocker';
import {
    type OpenedPart,
    useIsOpenHere,
    useOpenedPart,
} from '~/components/openedPart';
import { Button } from '~/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import { Kbd } from '~/components/ui/kbd';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuAction,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '~/components/ui/sidebar';
import {
    MORE_BELOW_CLASS,
    useHasMoreBelow,
} from '~/components/useHasMoreBelow';
import { ROLE, type Role } from '~/lib/auth/roles';
import { usePathname } from '~/lib/i18n/navigation';
import { cn } from '~/lib/utilities';

import {
    DashboardAccountMenu,
    DashboardAccountMenuSkeleton,
} from './DashboardAccountMenu';
import type { DashboardCommandPalette } from './DashboardCommandPalette';
import {
    loadCommandPalette,
    loadMenuDialog,
    prepareDialog,
} from './dashboardDialogs';
import { FOLDED_BEFORE_START_CLASS } from './DashboardFrame';
import { DashboardShortcuts } from './DashboardShortcuts';
import {
    DashboardToolPages,
    NAVIGATION_TEXT_CLASS,
} from './DashboardToolPages';
import type { DashboardUser } from './DashboardUser';
import { FoldedTool } from './FoldedTool';
import {
    type DashboardGroup,
    DashboardGroupId,
    dashboardGroupsFor,
    type DashboardItem,
    type DashboardLocation,
    dashboardLocation,
} from './navigationItems';
import { SessionWatch } from './SessionWatch';
import { useDialogOnDemand } from './useDialogOnDemand';
import { usePaletteHint, usePaletteShortcut } from './usePaletteShortcut';
import { DashboardUserContext, VisitorLock } from './VisitorLock';

interface SignedInProperties {
    readonly user: Promise<DashboardUser | null>;
}

const EVERYONE_GROUPS = sidebarGroupsFor(ROLE.USER);

export function DashboardNavigation({ user }: SignedInProperties) {
    const t = useTranslations('profile');
    const { isMobile } = useSidebar();
    const [isHelpOpen, setHelpOpen] = useState(false);
    const palette = useDialogOnDemand(loadCommandPalette);
    const paletteHint = usePaletteHint();
    const search = useOpenedPart();
    const openPalette = async () => {
        search.setIsOpen(true);
        if (!(await palette.demand())) search.setIsOpen(false);
    };
    usePaletteShortcut(() => {
        if (search.openedAt === null) void openPalette();
        else search.setIsOpen(false);
    });
    const list = useRef<HTMLDivElement>(null);
    const hasMoreBelow = useHasMoreBelow(list, !isMobile);
    return (
        <DashboardUserContext value={user}>
            <Suspense fallback={null}>
                <NavigationDialogs
                    isHelpOpen={isHelpOpen}
                    setHelpOpen={setHelpOpen}
                    onSearch={() => void openPalette()}
                    Palette={palette.Dialog}
                    search={search}
                    user={user}
                />
            </Suspense>
            <Suspense fallback={null}>
                <SessionWatch user={user} />
            </Suspense>
            {!isMobile && (
                <Sidebar
                    aria-label={t('shell.profile')}
                    className="print:hidden"
                    collapsible="icon"
                    role="navigation"
                    variant="inset"
                >
                    <SidebarHeader className="px-1 pt-1.5 group-data-[collapsible=icon]:px-1.5">
                        <div className="relative">
                            <Button
                                aria-label={t('search.placeholder')}
                                className="h-(--control-height) w-full justify-start px-3! font-normal text-ink-muted group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0! max-[1200px]:in-data-[starting=true]:justify-center max-[1200px]:in-data-[starting=true]:px-0!"
                                onClick={() => void openPalette()}
                                onFocus={() =>
                                    prepareDialog(loadCommandPalette)
                                }
                                onPointerEnter={() =>
                                    prepareDialog(loadCommandPalette)
                                }
                                type="button"
                                variant="outline"
                            >
                                <Search aria-hidden />
                                <span
                                    className={cn(
                                        'group-data-[collapsible=icon]:hidden',
                                        FOLDED_BEFORE_START_CLASS,
                                    )}
                                >
                                    {t('search.title')}
                                </span>
                            </Button>
                            <Kbd
                                aria-hidden
                                className={cn(
                                    'pointer-events-none absolute inset-y-0 right-3 my-auto bg-transparent p-0 font-mono font-normal group-data-[collapsible=icon]:hidden',
                                    FOLDED_BEFORE_START_CLASS,
                                )}
                            >
                                {paletteHint}
                            </Kbd>
                        </div>
                    </SidebarHeader>
                    <SidebarContent
                        className={cn(
                            'scrollbar-none px-1 pb-1 group-data-[collapsible=icon]:overflow-auto group-data-[collapsible=icon]:px-1.5',
                            hasMoreBelow && MORE_BELOW_CLASS,
                        )}
                        ref={list}
                    >
                        <Suspense
                            fallback={<NavigationGroups location={null} />}
                        >
                            <NavigationGroupsAtPath />
                        </Suspense>
                        <Suspense fallback={null}>
                            <StaffGroups user={user} />
                        </Suspense>
                    </SidebarContent>
                    <SidebarFooter className="mx-1 border-t border-line px-0 group-data-[collapsible=icon]:mx-1.5">
                        <Suspense fallback={<DashboardAccountMenuSkeleton />}>
                            <SignedInAccountMenu
                                user={user}
                                onHelp={() => setHelpOpen(true)}
                            />
                        </Suspense>
                    </SidebarFooter>
                </Sidebar>
            )}
        </DashboardUserContext>
    );
}

function NavigationDialogs({
    isHelpOpen,
    setHelpOpen,
    onSearch,
    Palette,
    search,
    user,
}: SignedInProperties & {
    readonly isHelpOpen: boolean;
    readonly setHelpOpen: (open: boolean) => void;
    readonly onSearch: () => void;
    readonly Palette: ComponentType<
        ComponentProps<typeof DashboardCommandPalette>
    > | null;
    readonly search: OpenedPart;
}) {
    const known = use(user);
    const groups = dashboardGroupsFor(known?.role ?? ROLE.USER);
    const { demand, Dialog: Menu } = useDialogOnDemand(loadMenuDialog);
    const { mobileMenu } = useSidebar();
    const { setIsOpen: setIsMenuOpen } = mobileMenu;
    const pathname = usePathname();
    const isMenuOpen = useIsOpenHere(mobileMenu, pathname);
    const isSearchOpen = useIsOpenHere(search, pathname);
    const isMenuMissing = isMenuOpen && Menu === null;
    useEffect(() => {
        if (!isMenuMissing) return;
        void (async () => {
            if (!(await demand())) setIsMenuOpen(false);
        })();
    }, [demand, isMenuMissing, setIsMenuOpen]);
    return (
        <>
            <DashboardShortcuts
                groups={groups}
                isOpen={isHelpOpen}
                onOpenChange={setHelpOpen}
            />
            {Palette !== null && (
                <Palette
                    groups={groups}
                    isOpen={isSearchOpen}
                    onOpenChange={search.setIsOpen}
                />
            )}
            {Menu !== null && (
                <Menu
                    groups={groups}
                    isOpen={isMenuOpen}
                    user={known}
                    onHelp={() => setHelpOpen(true)}
                    onSearch={onSearch}
                />
            )}
        </>
    );
}

function NavigationGroup({
    group,
    location,
}: {
    readonly group: DashboardGroup;
    readonly location: DashboardLocation | null;
}) {
    const t = useTranslations('profile.navigation.groups');
    const { state } = useSidebar();
    const [isOpen, setIsOpen] = useState(true);
    const items = (
        <SidebarMenu className="gap-0">
            {group.items.map((entry) => (
                <NavigationItem
                    entry={entry}
                    key={entry.href}
                    location={location}
                />
            ))}
        </SidebarMenu>
    );
    if (group.id === DashboardGroupId.Workspace)
        return <SidebarGroup className="px-0 py-1">{items}</SidebarGroup>;
    return (
        <Collapsible
            className="group/collapsible"
            onOpenChange={setIsOpen}
            open={isOpen || state === 'collapsed'}
        >
            <SidebarGroup className="px-0 py-1">
                <SidebarGroupLabel
                    asChild
                    className={cn(
                        'h-7.5 pr-1.75 pl-2 text-ink-muted transition-colors group-data-[collapsible=icon]:invisible group-data-[collapsible=icon]:-mt-7.5 hover:text-ink',
                        FOLDED_BEFORE_START_CLASS,
                    )}
                >
                    <CollapsibleTrigger>
                        {t(group.id)}
                        <ChevronDown
                            aria-hidden
                            className="ml-auto size-3.5! transition-transform group-data-[state=closed]/collapsible:-rotate-90 motion-reduce:transition-none"
                        />
                    </CollapsibleTrigger>
                </SidebarGroupLabel>
                <CollapsibleContent>{items}</CollapsibleContent>
            </SidebarGroup>
        </Collapsible>
    );
}

function NavigationGroups({
    location,
}: {
    readonly location: DashboardLocation | null;
}) {
    return EVERYONE_GROUPS.map((group) => (
        <NavigationGroup group={group} key={group.id} location={location} />
    ));
}

function NavigationGroupsAtPath() {
    return <NavigationGroups location={dashboardLocation(usePathname())} />;
}

function NavigationItem({
    entry,
    location,
}: {
    readonly entry: DashboardItem;
    readonly location: DashboardLocation | null;
}) {
    const isHere = location?.item.href === entry.href;
    return entry.pages('').length === 0 ? (
        <SidebarMenuItem>
            <NavigationItemLink entry={entry} isActive={isHere} />
        </SidebarMenuItem>
    ) : (
        <NavigationTool
            activePage={isHere ? (location.page?.href ?? null) : null}
            entry={entry}
            isHere={isHere}
        />
    );
}

function NavigationItemLink({
    entry,
    isActive,
    onClick,
}: {
    readonly entry: DashboardItem;
    readonly isActive: boolean;
    readonly onClick?: () => void;
}) {
    const label = useTranslations('profile.navigation.items')(entry.label);
    return (
        <SidebarMenuButton
            asChild
            className={cn('gap-2.5 px-2', NAVIGATION_TEXT_CLASS)}
            isActive={isActive}
            tooltip={label}
        >
            <BlockableLink
                aria-current={isActive ? 'page' : undefined}
                href={entry.href}
                onClick={() => onClick?.()}
            >
                <entry.icon aria-hidden />
                <span>{label}</span>
                <VisitorLock href={entry.href} />
            </BlockableLink>
        </SidebarMenuButton>
    );
}

function NavigationTool({
    activePage,
    entry,
    isHere,
}: {
    readonly activePage: null | string;
    readonly entry: DashboardItem;
    readonly isHere: boolean;
}) {
    const t = useTranslations('profile');
    const { state } = useSidebar();
    const [choice, setChoice] = useState<boolean | null>(null);
    if (state === 'collapsed')
        return (
            <FoldedTool activePage={activePage} entry={entry} isHere={isHere} />
        );
    return (
        <Collapsible
            asChild
            className="group/tool"
            onOpenChange={setChoice}
            open={choice ?? isHere}
        >
            <SidebarMenuItem>
                <NavigationItemLink
                    entry={entry}
                    isActive={isHere && activePage === null}
                    onClick={() => setChoice(null)}
                />
                <CollapsibleTrigger asChild>
                    <SidebarMenuAction
                        aria-label={t('shell.pagesOf', {
                            tool: t(`navigation.items.${entry.label}`),
                        })}
                        className={cn(
                            'text-ink-muted',
                            FOLDED_BEFORE_START_CLASS,
                        )}
                    >
                        <ChevronRight
                            aria-hidden
                            className="size-3.5! transition-transform group-data-[state=open]/tool:rotate-90 motion-reduce:transition-none"
                        />
                    </SidebarMenuAction>
                </CollapsibleTrigger>
                <CollapsibleContent>
                    <DashboardToolPages
                        activeHref={activePage}
                        className={FOLDED_BEFORE_START_CLASS}
                        tool={entry}
                    />
                </CollapsibleContent>
            </SidebarMenuItem>
        </Collapsible>
    );
}

function sidebarGroupsFor(role: Role): readonly DashboardGroup[] {
    return dashboardGroupsFor(role).map((group) => ({
        ...group,
        items: group.items.filter((entry) => !entry.isInAccountMenu),
    }));
}

function SignedInAccountMenu({
    user,
    onHelp,
}: SignedInProperties & { readonly onHelp: () => void }) {
    return <DashboardAccountMenu onHelp={onHelp} user={use(user)} />;
}

function StaffGroups({ user }: SignedInProperties) {
    const location = dashboardLocation(usePathname());
    return dashboardGroupsFor(use(user)?.role ?? ROLE.USER)
        .filter((group) => group.id === DashboardGroupId.Admin)
        .map((group) => (
            <NavigationGroup group={group} key={group.id} location={location} />
        ));
}
