import { expect, type Locator, type Page } from '@playwright/test';

import type { Locale } from '~/lib/i18n/Locale';

import { localizedPath } from '~/lib/i18n/localePath';
import { isPrivatePath } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';

export const COMPUTER_WIDTH = 1440;
export const PHONE_WIDTH = 390;

export enum OpenedPart {
    List = '[role="listbox"]',
    Menu = '[role="menu"]',
    NavigationPanel = '[data-slot="navigation-menu-viewport"]',
    Window = '[role="dialog"]',
}

export interface Opening {
    readonly address: string;
    readonly isHovered?: boolean;
    readonly isPrivate?: boolean;
    readonly keepsFocus?: boolean;
    readonly name: string;
    readonly part: OpenedPart;
    readonly trigger: (page: Page) => Locator;
    readonly widths: readonly number[];
}

const BOTH_WIDTHS = [PHONE_WIDTH, COMPUTER_WIDTH];
const LANGUAGE_BUTTON = /^Language: /u;
const LIVE_PAGE = ['auth', 'dashboard', 'own-scrollbar']
    .map((mark) => `html[data-${mark}="true"]`)
    .join(', ');
const MISSING_TITLE = /^(?:Page not found|Pagina niet gevonden)/u;
const REVEALING_KEY = 'Control+f';
const SETTLED_WITHIN_MS = 25_000;
const SPOTIFY = 'https://open.spotify.com/**';
const STILL_LOADING = '[aria-busy="true"]:visible';

const FIXED_ROUTES = fixedRoutesIn(routes);

export const PRIVATE_ROUTES = FIXED_ROUTES.filter(isPrivatePath);
export const PUBLIC_ROUTES = FIXED_ROUTES.filter(
    (route) => !isPrivatePath(route),
);

export const OPENINGS: readonly Opening[] = [
    {
        address: routes.contact,
        name: 'the account menu',
        part: OpenedPart.Menu,
        trigger: accountButton,
        widths: BOTH_WIDTHS,
    },
    {
        address: routes.contact,
        isPrivate: true,
        name: 'the account menu of a person who is logged in',
        part: OpenedPart.Menu,
        trigger: accountButton,
        widths: BOTH_WIDTHS,
    },
    {
        address: routes.contact,
        name: 'the language menu of the footer',
        part: OpenedPart.Menu,
        trigger: (page) =>
            page
                .getByRole('contentinfo')
                .getByRole('button', { name: LANGUAGE_BUTTON }),
        widths: BOTH_WIDTHS,
    },
    {
        address: routes.contact,
        isHovered: true,
        name: 'the main menu',
        part: OpenedPart.NavigationPanel,
        trigger: (page) =>
            page
                .getByRole('navigation', { exact: true, name: 'Main' })
                .getByRole('button', { exact: true, name: 'Tools' }),
        widths: [COMPUTER_WIDTH],
    },
    {
        address: routes.contact,
        keepsFocus: true,
        name: 'the phone menu',
        part: OpenedPart.Window,
        trigger: (page) => page.getByRole('button', { name: 'Open menu' }),
        widths: [PHONE_WIDTH],
    },
    {
        address: routes.propCalculator.index,
        name: 'the language menu of the dashboard',
        part: OpenedPart.Menu,
        trigger: (page) =>
            page
                .getByRole('banner')
                .getByRole('button', { name: LANGUAGE_BUTTON }),
        widths: BOTH_WIDTHS,
    },
    {
        address: routes.propCalculator.index,
        keepsFocus: true,
        name: 'the phone menu of the dashboard',
        part: OpenedPart.Window,
        trigger: (page) =>
            page.getByRole('button', { name: 'Open navigation' }),
        widths: [PHONE_WIDTH],
    },
    {
        address: routes.propCalculator.index,
        keepsFocus: true,
        name: 'the search',
        part: OpenedPart.Window,
        trigger: (page) =>
            page.getByRole('button', { name: 'Search pages and tools' }),
        widths: [COMPUTER_WIDTH],
    },
    {
        address: routes.profile.index,
        isPrivate: true,
        name: 'the account menu of the dashboard',
        part: OpenedPart.Menu,
        trigger: (page) =>
            page.getByRole('button', { name: /^Account menu for /u }),
        widths: [COMPUTER_WIDTH],
    },
    {
        address: routes.propCalculator.positionSize,
        name: 'the list of firms',
        part: OpenedPart.List,
        trigger: (page) => page.locator('#firm-select'),
        widths: BOTH_WIDTHS,
    },
    {
        address: routes.propCalculator.sizing,
        keepsFocus: true,
        name: 'the window with the inputs',
        part: OpenedPart.Window,
        trigger: (page) => page.getByRole('button', { name: 'Change inputs' }),
        widths: BOTH_WIDTHS,
    },
];

export async function openPage(page: Page, address: string): Promise<void> {
    await page.route(SPOTIFY, (route) => route.abort());
    await page.goto(address);
    await settle(page);
}

export async function openPart(
    page: Page,
    { isHovered = false, part, trigger }: Opening,
): Promise<Locator> {
    const button = trigger(page);
    await (isHovered ? button.hover() : button.click());
    const opened = page.locator(part).filter({ visible: true });
    await expect(opened).toContainText(/\S/u);
    return opened;
}

export async function openRoute(
    page: Page,
    route: string,
    locale: Locale,
): Promise<void> {
    await openPage(page, localizedPath(route, locale));
    await expect(page).not.toHaveTitle(MISSING_TITLE);
}

export async function settle(page: Page): Promise<void> {
    await expect(page.locator(LIVE_PAGE)).toBeAttached();
    await expect(async () => {
        await page.keyboard.press(REVEALING_KEY);
        await expect(page.locator(STILL_LOADING)).toHaveCount(0, {
            timeout: 1000,
        });
    }).toPass({ timeout: SETTLED_WITHIN_MS });
}

function accountButton(page: Page): Locator {
    return page.getByRole('button', { name: 'Account and settings' });
}

function fixedRoutesIn(branch: unknown): readonly string[] {
    if (typeof branch === 'string') return [branch];
    return typeof branch === 'object' && branch !== null
        ? Object.values(branch).flatMap((inner) => fixedRoutesIn(inner))
        : [];
}
