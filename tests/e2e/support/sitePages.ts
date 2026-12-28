import { expect, type Locator, type Page } from '@playwright/test';

import { EmailLink } from '~/lib/auth/EmailLink';
import { DEFAULT_LOCALE, type Locale } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { isPrivatePath } from '~/lib/site/privateRoutes';
import { routes, withQuery } from '~/lib/site/routes';

export const COMPUTER_WIDTH = 1440;
export const MISSING_PRIVATE_PAGE = `${routes.profile.index}/unknown`;
export const PHONE_WIDTH = 390;

export enum OpenedPart {
    List = '[role="listbox"]',
    Menu = '[role="menu"]',
    NavigationPanel = '[data-slot="navigation-menu-viewport"]',
    Question = '[role="alertdialog"]',
    Window = '[role="dialog"]',
}

export interface Opening {
    readonly address: string;
    readonly holdsPage?: boolean;
    readonly isHovered?: boolean;
    readonly isPrivate?: boolean;
    readonly keepsFocus?: boolean;
    readonly name: string;
    readonly part: OpenedPart;
    readonly trigger: (page: Page) => Locator;
    readonly widths: readonly number[];
}

interface RecordKind {
    readonly list: string;
    readonly name: string;
    readonly parent: string;
}

const BOTH_WIDTHS = [PHONE_WIDTH, COMPUTER_WIDTH];
const LANGUAGE_BUTTON = /^Language: /u;
const LIVE_PAGE = [
    'html[data-auth="true"]',
    'html[data-dashboard="true"]:has([data-starting="false"])',
    'html[data-own-scrollbar="true"]',
].join(', ');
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

export const OTHER_PUBLIC_SCREENS = [
    '/unknown',
    withQuery(routes.auth.error, {
        error: 'TOKEN_EXPIRED',
        link: EmailLink.PasswordReset,
    }),
    withQuery(routes.auth.forgotPassword, { sent: 1 }),
    withQuery(routes.auth.resetPassword, { token: 'unused' }),
    withQuery(routes.auth.verifyRequest, { link: EmailLink.Verification }),
];

export const RECORDS: readonly RecordKind[] = [
    {
        list: routes.accounting.runs,
        name: 'import',
        parent: routes.accounting.run(''),
    },
    {
        list: routes.lifting.exercises,
        name: 'exercise',
        parent: routes.lifting.exercise(''),
    },
    {
        list: routes.lifting.history,
        name: 'workout',
        parent: routes.lifting.workout(''),
    },
    {
        list: routes.lifting.programs,
        name: 'program',
        parent: routes.lifting.program(''),
    },
    {
        list: routes.propCalculator.accounts.index,
        name: 'prop account',
        parent: routes.propCalculator.accounts.detail(''),
    },
];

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
        holdsPage: true,
        keepsFocus: true,
        name: 'the phone menu of the dashboard',
        part: OpenedPart.Window,
        trigger: (page) =>
            page.getByRole('button', { name: 'Open navigation' }),
        widths: [PHONE_WIDTH],
    },
    {
        address: routes.propCalculator.index,
        holdsPage: true,
        keepsFocus: true,
        name: 'the search',
        part: OpenedPart.Window,
        trigger: (page) =>
            page.getByRole('button', { name: 'Search pages and tools' }),
        widths: [COMPUTER_WIDTH],
    },
    {
        address: routes.profile.index,
        holdsPage: true,
        isPrivate: true,
        name: 'the account menu of the dashboard',
        part: OpenedPart.Menu,
        trigger: (page) =>
            page.getByRole('button', { name: /^Account menu for /u }),
        widths: [COMPUTER_WIDTH],
    },
    {
        address: routes.propCalculator.positionSize,
        holdsPage: true,
        name: 'the list of firms',
        part: OpenedPart.List,
        trigger: (page) => page.locator('#firm-select'),
        widths: BOTH_WIDTHS,
    },
    {
        address: routes.propCalculator.sizing,
        holdsPage: true,
        keepsFocus: true,
        name: 'the window with the inputs',
        part: OpenedPart.Window,
        trigger: (page) => page.getByRole('button', { name: 'Change inputs' }),
        widths: BOTH_WIDTHS,
    },
    {
        address: routes.profile.account,
        holdsPage: true,
        isPrivate: true,
        name: 'the question before an account is deleted',
        part: OpenedPart.Question,
        trigger: (page) => page.getByRole('button', { name: 'Delete account' }),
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

export async function openRecord(
    page: Page,
    record: RecordKind,
): Promise<void> {
    await openRoute(page, record.list, DEFAULT_LOCALE);
    let address: string | undefined;
    await expect(async () => {
        [address] = await recordsOf(page, record);
        expect(address, `one ${record.name}`).toBeDefined();
    }).toPass({ timeout: 10_000 });
    if (address === undefined)
        throw new Error(`The test database holds no ${record.name}`);
    await openRoute(page, address, DEFAULT_LOCALE);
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
        expect(await page.evaluate(controlsWithoutCode)).toEqual([]);
    }).toPass({ timeout: SETTLED_WITHIN_MS });
}

function accountButton(page: Page): Locator {
    return page.getByRole('button', { name: 'Account and settings' });
}

function controlsWithoutCode(): readonly string[] {
    return [
        ...document.querySelectorAll(
            'main :is(button, input, select, textarea)',
        ),
    ]
        .filter(
            (control) =>
                control.checkVisibility({ visibilityProperty: true }) &&
                !Object.keys(control).some((key) => key.startsWith('__react')),
        )
        .map((control) => control.outerHTML.slice(0, 80));
}

function fixedRoutesIn(branch: unknown): readonly string[] {
    if (typeof branch === 'string') return [branch];
    return typeof branch === 'object' && branch !== null
        ? Object.values(branch).flatMap((inner) => fixedRoutesIn(inner))
        : [];
}

async function recordsOf(
    page: Page,
    { parent }: RecordKind,
): Promise<readonly string[]> {
    const addresses = await page
        .locator(`a[href^="${parent}"]`)
        .evaluateAll((links) =>
            links.map((link) => link.getAttribute('href') ?? ''),
        );
    return addresses.filter(
        (address) =>
            !PRIVATE_ROUTES.includes(address) &&
            /^[^/?#]+$/u.test(address.slice(parent.length)),
    );
}
