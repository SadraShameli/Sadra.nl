import type { NavigationKey } from '~/app/[locale]/(app)/_components/routeSubnavLinks';

import { HomeSectionId } from '~/lib/site/homeSections';
import { routes } from '~/lib/site/routes';

export enum NavMenuId {
    About = 'about',
    Portfolio = 'portfolio',
    SensorHub = 'sensor-hub',
    Tools = 'tools',
}

interface NavMenuTitle {
    readonly id: NavMenuId;
    readonly labelKey: NavigationKey;
}

export const NAV_MENU_TITLES: readonly NavMenuTitle[] = [
    { id: NavMenuId.Portfolio, labelKey: 'homeSections.portfolio' },
    { id: NavMenuId.SensorHub, labelKey: 'homeSections.sensorHub' },
    { id: NavMenuId.Tools, labelKey: 'homeSections.tools' },
    { id: NavMenuId.About, labelKey: 'homeSections.about' },
];

export const HOME_SECTION_MENU: Readonly<Record<HomeSectionId, NavMenuId>> = {
    [HomeSectionId.About]: NavMenuId.About,
    [HomeSectionId.Portfolio]: NavMenuId.Portfolio,
    [HomeSectionId.Readings]: NavMenuId.SensorHub,
    [HomeSectionId.Recordings]: NavMenuId.SensorHub,
    [HomeSectionId.SensorHub]: NavMenuId.SensorHub,
};

const PATH_MENUS: readonly (readonly [string, NavMenuId])[] = [
    [routes.propCalculator.index, NavMenuId.Tools],
    [routes.tradeChecklist.index, NavMenuId.Tools],
    [routes.lifting.index, NavMenuId.Tools],
    [routes.accounting.index, NavMenuId.Tools],
    [routes.contact, NavMenuId.About],
    [routes.legal.privacy, NavMenuId.About],
    [routes.legal.terms, NavMenuId.About],
];

export function navMenuForPath(pathname: string): NavMenuId | null {
    const match = PATH_MENUS.find(
        ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
    return match === undefined ? null : match[1];
}
