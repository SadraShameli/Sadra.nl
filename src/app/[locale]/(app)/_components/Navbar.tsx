'use client';

import { House, Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSelectedLayoutSegment } from 'next/navigation';
import {
    type MouseEvent,
    type ReactNode,
    Suspense,
    useId,
    useRef,
    useState,
} from 'react';

import { BlockableLink } from '~/components/NavigationBlocker';
import { useIsOpenHere, useOpenedPart } from '~/components/openedPart';
import { Button } from '~/components/ui/button';
import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuList,
    NavigationMenuTrigger,
    NavigationMenuViewport,
} from '~/components/ui/navigation-menu';
import { useLoadedOnIntent } from '~/components/useLoadedOnIntent';
import { usePathname } from '~/lib/i18n/navigation';
import { MISSING_SEGMENT } from '~/lib/site/missingPage';
import { routes } from '~/lib/site/routes';
import { cn } from '~/lib/utilities';

import {
    HOME_SECTION_MENU,
    NAV_MENU_TITLES,
    navMenuForPath,
    type NavMenuId,
} from './navigation/navMenus';
import { NAV_PANEL_CLASS } from './navigation/navMenuStyle';
import { clickedLink, returnToSection } from './navigation/sectionClick';
import {
    type ActiveHomeNavItem,
    HomeNavTarget,
    useActiveHomeNavItem,
} from './useActiveHomeNavItem';
import { useHeaderHeightVariable } from './useHeaderHeightVariable';
import { useIntentPrefetch } from './useIntentPrefetch';
import { useSlidingIndicator } from './useSlidingIndicator';

type NavbarHighlight = HomeNavTarget | NavMenuId;

type NavMenuExtras = Readonly<Partial<Record<NavMenuId, ReactNode>>>;

const CLOSED_MENU = '';

interface NavbarProperties {
    readonly accountMenu: ReactNode;
    readonly menuExtras: NavMenuExtras;
}

export default function Navbar(properties: NavbarProperties) {
    const headerReference = useRef<HTMLElement>(null);
    useHeaderHeightVariable(headerReference);
    return (
        <header
            className={cn(
                'app-shell__navbar',
                'sticky inset-x-0 top-0 z-50 header-veil before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:-bottom-5 before:-z-1 before:bg-linear-to-b before:from-ground before:from-75% before:to-transparent',
            )}
            ref={headerReference}
        >
            <Suspense
                fallback={
                    <NavbarView {...properties} isMissing pathname={null} />
                }
            >
                <NavbarAtPath {...properties} />
            </Suspense>
        </header>
    );
}

function NavbarAtPath(properties: NavbarProperties) {
    const pathname = usePathname();
    const isMissing = useSelectedLayoutSegment() === MISSING_SEGMENT;
    return (
        <NavbarView {...properties} isMissing={isMissing} pathname={pathname} />
    );
}

function navbarHighlight(
    pathname: null | string,
    activeItem: ActiveHomeNavItem | null,
): NavbarHighlight | null {
    if (activeItem === null) {
        return pathname === null ? null : navMenuForPath(pathname);
    }
    return activeItem === HomeNavTarget.Top
        ? HomeNavTarget.Top
        : HOME_SECTION_MENU[activeItem];
}

function isMousePressOnOpen({
    currentTarget,
    nativeEvent,
}: MouseEvent<HTMLElement>): boolean {
    return (
        currentTarget.getAttribute('aria-expanded') === 'true' &&
        nativeEvent instanceof PointerEvent &&
        nativeEvent.pointerType === 'mouse'
    );
}

function NavbarView({
    accountMenu,
    isMissing,
    menuExtras,
    pathname,
}: NavbarProperties & {
    readonly isMissing: boolean;
    readonly pathname: null | string;
}) {
    const t = useTranslations('navigation');
    const homePrefetch = useIntentPrefetch();
    const phoneMenu = useOpenedPart();
    const isMobileMenuOpen = useIsOpenHere(phoneMenu, pathname);
    const desktopMenu = useOpenedPart();
    const isDesktopMenuOpen = useIsOpenHere(desktopMenu, pathname);
    const [lastMenu, setLastMenu] = useState(CLOSED_MENU);
    const openMenu = isDesktopMenuOpen ? lastMenu : CLOSED_MENU;
    const setOpenMenu = (next: string) => {
        setLastMenu(next);
        desktopMenu.setIsOpen(next !== CLOSED_MENU);
    };
    const { activeItem, pin } = useActiveHomeNavItem(pathname === routes.home);
    const indicatorReference = useRef<HTMLSpanElement>(null);
    const barReference = useRef<HTMLDivElement>(null);
    const toggleReference = useRef<HTMLButtonElement>(null);
    const phoneMenuId = useId();
    const desktop = useLoadedOnIntent(loadDesktopPanel);
    const phone = useLoadedOnIntent(loadPhonePanel);
    const [Panel, PhoneMenu] = [desktop.Part, phone.Part];
    const isPhoneMenuShown = isMobileMenuOpen && PhoneMenu !== null;
    const itemReferences = useRef(new Map<NavbarHighlight, HTMLElement>());
    const highlight = navbarHighlight(isMissing ? null : pathname, activeItem);
    useSlidingIndicator(indicatorReference, itemReferences, highlight);
    const registerItem =
        (item: NavbarHighlight) => (element: HTMLElement | null) => {
            if (element === null) itemReferences.current.delete(item);
            else itemReferences.current.set(item, element);
        };

    return (
        <div className="flex justify-center px-4 pt-4.5 pb-3">
            <NavigationMenu
                aria-label={t('menu.main')}
                className="h-[calc(var(--bar-height)+2px)] w-full max-w-capsule [--bar-height:3.75rem]"
                delayDuration={80}
                onValueChange={(next) => {
                    if (next !== CLOSED_MENU)
                        desktop.needPart((isShown) =>
                            setOpenMenu(isShown ? next : CLOSED_MENU),
                        );
                    setOpenMenu(next);
                }}
                value={openMenu}
            >
                <div
                    className="absolute inset-x-0 top-0 grid overflow-hidden rounded-4xl border glass transition-colors duration-200 data-[open=true]:bg-ground"
                    data-open={openMenu !== CLOSED_MENU}
                    data-slot="navbar-shape"
                    ref={barReference}
                >
                    <div className="pointer-events-none z-1 col-start-1 row-start-1 flex h-(--bar-height) items-center justify-between gap-1.5 px-2 *:pointer-events-auto">
                        <div className="relative flex items-center gap-0.5">
                            <span
                                aria-hidden
                                className="pointer-events-none absolute top-0 left-0 rounded-full bg-surface-high opacity-0 transition-[transform,width,height,opacity] duration-300 ease-out motion-reduce:transition-none"
                                ref={indicatorReference}
                            />
                            <Button
                                asChild
                                className="app-shell__home"
                                onFocus={() => setOpenMenu(CLOSED_MENU)}
                                size="icon-tap"
                                variant="capsule"
                            >
                                <BlockableLink
                                    aria-current={
                                        activeItem === HomeNavTarget.Top
                                            ? 'location'
                                            : undefined
                                    }
                                    aria-label={t('menu.home')}
                                    href={routes.home}
                                    {...homePrefetch}
                                    onClick={() => pin(HomeNavTarget.Top)}
                                >
                                    <House aria-hidden strokeWidth={1.6} />
                                </BlockableLink>
                            </Button>
                            <NavigationMenuList
                                className="hidden md:flex"
                                onFocus={desktop.loadPart}
                                onPointerEnter={desktop.loadPart}
                            >
                                {NAV_MENU_TITLES.map((item) => (
                                    <NavigationMenuItem
                                        key={item.id}
                                        value={item.id}
                                    >
                                        <NavigationMenuTrigger
                                            aria-current={
                                                highlight === item.id
                                                    ? 'location'
                                                    : undefined
                                            }
                                            onClick={(event) => {
                                                if (isMousePressOnOpen(event))
                                                    event.preventDefault();
                                            }}
                                            ref={registerItem(item.id)}
                                        >
                                            {t(item.labelKey)}
                                        </NavigationMenuTrigger>
                                        <NavigationMenuContent
                                            onClick={(event) => {
                                                const link = clickedLink(event);
                                                if (link === null) return;
                                                returnToSection(link);
                                                setOpenMenu(CLOSED_MENU);
                                            }}
                                        >
                                            {Panel === null ? (
                                                <div
                                                    className={NAV_PANEL_CLASS}
                                                />
                                            ) : (
                                                <Panel
                                                    extra={menuExtras[item.id]}
                                                    id={item.id}
                                                />
                                            )}
                                        </NavigationMenuContent>
                                    </NavigationMenuItem>
                                ))}
                            </NavigationMenuList>
                        </div>

                        <div
                            className="flex items-center lg:gap-1"
                            onFocus={() => setOpenMenu(CLOSED_MENU)}
                        >
                            {accountMenu}
                            <Button
                                aria-busy={
                                    isMobileMenuOpen && !isPhoneMenuShown
                                }
                                aria-controls={
                                    isPhoneMenuShown ? phoneMenuId : undefined
                                }
                                aria-expanded={isPhoneMenuShown}
                                aria-haspopup="dialog"
                                aria-label={t(
                                    isPhoneMenuShown
                                        ? 'menu.close'
                                        : 'menu.open',
                                )}
                                className="app-shell__menu-toggle aria-busy:opacity-60 md:hidden"
                                data-state={
                                    isPhoneMenuShown ? 'open' : 'closed'
                                }
                                onBlur={() => {
                                    if (!isPhoneMenuShown)
                                        phoneMenu.setIsOpen(false);
                                }}
                                onClick={() => {
                                    if (!isPhoneMenuShown)
                                        phone.needPart(phoneMenu.setIsOpen);
                                    phoneMenu.setIsOpen(!isPhoneMenuShown);
                                }}
                                onFocus={phone.loadPart}
                                onPointerDown={phone.loadPart}
                                ref={toggleReference}
                                size="icon-tap"
                                type="button"
                                variant="capsule"
                            >
                                {isPhoneMenuShown ? (
                                    <X aria-hidden strokeWidth={1.6} />
                                ) : (
                                    <Menu aria-hidden strokeWidth={1.6} />
                                )}
                            </Button>
                            {PhoneMenu === null ? null : (
                                <PhoneMenu
                                    bar={barReference}
                                    extras={menuExtras}
                                    id={phoneMenuId}
                                    isOpen={isMobileMenuOpen}
                                    onOpenChange={phoneMenu.setIsOpen}
                                    toggle={toggleReference}
                                />
                            )}
                        </div>
                    </div>
                    <NavigationMenuViewport className="col-start-1 row-start-1 hidden md:block" />
                </div>
            </NavigationMenu>
        </div>
    );
}

async function loadDesktopPanel() {
    const { DesktopMenuPanel } = await import('./navigation/NavMenuPanels');
    return DesktopMenuPanel;
}

async function loadPhonePanel() {
    const { PhoneMenu } = await import('./navigation/PhoneMenu');
    return PhoneMenu;
}
