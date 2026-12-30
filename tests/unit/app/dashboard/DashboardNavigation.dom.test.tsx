import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withPageMessages } from '~tests/stubs/withMessages';

import { DashboardFrame } from '~/app/[locale]/(dashboard)/_components/DashboardFrame';
import { DashboardNavigation } from '~/app/[locale]/(dashboard)/_components/DashboardNavigation';
import { DashboardTopbar } from '~/app/[locale]/(dashboard)/_components/DashboardTopbar';
import type { DashboardUser } from '~/app/[locale]/(dashboard)/_components/DashboardUser';
import { publishCrumb } from '~/app/[locale]/(dashboard)/_components/pageCrumbStore';
import { NavigationBlockerProvider } from '~/components/NavigationBlocker';
import { coverPage, uncoverPage } from '~/lib/auth/pageCover';
import { ROLE } from '~/lib/auth/roles';
import { Locale } from '~/lib/i18n/Locale';
import { routes } from '~/lib/site/routes';

const ROOT_USER: DashboardUser = {
    email: 'ada@example.test',
    name: 'Ada Lovelace',
    role: ROLE.ROOT,
    shownSession: { refreshAt: null, userId: 'ada' },
};

const LOCK = '[role="img"][aria-label="Needs a login"]';
const LIFTING_SETTINGS = '/profile/lifting/settings';

const navigation = vi.hoisted(() => ({ pathname: '' }));

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('next/navigation', () => ({
    usePathname: () => navigation.pathname,
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('~/lib/auth/client', () => ({ authClient: { signOut: vi.fn() } }));

class SilentObserver {
    disconnect(): void {
        return;
    }

    observe(): void {
        return;
    }

    unobserve(): void {
        return;
    }
}

function labels(selector: string): (null | string)[] {
    return [...document.querySelectorAll(selector)].map((node) =>
        node.getAttribute('aria-label'),
    );
}

function navigationLinks(): (null | string)[] {
    return [
        ...document.querySelectorAll('[data-sidebar="menu-button"][href]'),
    ].map((link) => link.textContent);
}

function pathInTopbar(): null | string | undefined {
    return document.querySelector('header nav')?.textContent;
}

function shell(locale: Locale, user: Promise<DashboardUser | null>): ReactNode {
    return withPageMessages(
        locale,
        ['profile'],
        <QueryClientProvider client={new QueryClient()}>
            <NavigationBlockerProvider>
                <DashboardFrame
                    sidebar={<DashboardNavigation user={user} />}
                    header={<DashboardTopbar user={user} />}
                >
                    {null}
                </DashboardFrame>
            </NavigationBlockerProvider>
        </QueryClientProvider>,
    );
}

async function shown(selector: string): Promise<void> {
    await vi.waitFor(async () => {
        await act(() => Promise.resolve());
        expect(document.querySelector(selector)).not.toBeNull();
    });
}

describe('the dashboard navigation', () => {
    let container: HTMLDivElement;
    let root: Root;

    async function render(
        locale: Locale,
        {
            isPhone = false,
            user: signedIn = ROOT_USER,
        }: {
            readonly isPhone?: boolean;
            readonly user?: DashboardUser | null;
        } = {},
    ): Promise<void> {
        vi.stubGlobal('matchMedia', () => ({
            addEventListener: vi.fn(),
            matches: isPhone,
            removeEventListener: vi.fn(),
        }));
        const user = Promise.resolve(signedIn);
        window.history.replaceState(null, '', navigation.pathname);
        await act(async () => {
            root.render(shell(locale, user));
            await user;
        });
    }

    async function goTo(pathname: string, isPhone: boolean): Promise<void> {
        navigation.pathname = pathname;
        await render(Locale.English, { isPhone });
    }

    async function gone(selector: string): Promise<void> {
        await vi.waitFor(async () => {
            await act(() => Promise.resolve());
            expect(document.querySelector(selector)).toBeNull();
        });
    }

    async function pressShortcut(): Promise<void> {
        await act(async () => {
            window.dispatchEvent(
                new KeyboardEvent('keydown', { ctrlKey: true, key: 'k' }),
            );
            await Promise.resolve();
        });
    }

    beforeEach(() => {
        vi.stubGlobal('ResizeObserver', SilentObserver);
        Element.prototype.scrollIntoView = vi.fn<() => void>();
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        navigation.pathname = LIFTING_SETTINGS;
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        window.history.replaceState(null, '', '/');
        vi.unstubAllGlobals();
    });

    it('keeps one workspace main inside the inset frame when collapsing the sidebar', async () => {
        await render(Locale.English);
        const sidebar = container.querySelector('[data-slot=sidebar]');
        const main = container.querySelector('main');
        expect(sidebar?.getAttribute('data-variant')).toBe('inset');
        expect(main?.getAttribute('data-slot')).toBe('sidebar-inset');
        const previous = sidebar?.getAttribute('data-state');
        act(() =>
            container
                .querySelector<HTMLButtonElement>(
                    '[aria-label="Toggle sidebar"]',
                )
                ?.click(),
        );
        expect(sidebar?.getAttribute('data-state')).not.toBe(previous);
        expect(container.querySelector('main')).toBe(main);
        act(() =>
            container
                .querySelector<HTMLButtonElement>(
                    '[aria-label="Toggle sidebar"]',
                )
                ?.click(),
        );
    });
    it('lists every page in English', async () => {
        await render(Locale.English);
        expect(navigationLinks()).toEqual([
            'Overview',
            'Trade checklist',
            'Prop accounts',
            'Prop calculator',
            'Lifting tracker',
            'Accounting',
            'Sensor Hub',
            'Users',
            'CVs',
        ]);
        expect(container.querySelector('header')?.textContent).toBe(
            'Lifting trackerSettingsView site',
        );
    });

    it('lists every page in Dutch', async () => {
        await render(Locale.Dutch);
        expect(navigationLinks()).toEqual([
            'Overzicht',
            'Trade-checklist',
            'Prop-accounts',
            'Prop-calculator',
            'Krachttraining',
            'Boekhouding',
            'Sensor Hub',
            'Gebruikers',
            'Cv’s',
        ]);
        expect(container.textContent).not.toContain('Werkruimte');
        expect(container.textContent).toContain('Beheer');
        expect(container.querySelector('header')?.textContent).toBe(
            'KrachttrainingInstellingenNaar de site',
        );
    });

    it('keeps the language picker in the top bar for visitors', async () => {
        await render(Locale.Dutch, { user: null });
        const picker = container.querySelector(
            ':scope header [aria-label="Taal: Nederlands, NL"]',
        );
        expect(picker).not.toBeNull();
        expect(picker?.className).not.toContain('hidden');
        expect(
            picker?.parentElement?.nextElementSibling?.getAttribute(
                'aria-label',
            ),
        ).toBe('Wisselen tussen licht en donker');
    });

    it('opens the menu of a phone in Dutch', async () => {
        await render(Locale.Dutch, { isPhone: true });
        expect(navigationLinks()).toEqual([]);
        const opener = container.querySelector<HTMLButtonElement>(
            ':scope header [aria-label="Navigatie openen"]',
        );
        act(() => opener?.click());
        await shown('[role="dialog"]');
        const menu = document.querySelector('[role="dialog"]');
        expect(menu?.textContent).toContain('Overzicht');
        expect(
            menu?.querySelector('[data-sidebar=menu-button]'),
        ).not.toBeNull();
        expect(labels('[role="dialog"] nav')).toEqual(['Profiel']);
        expect(
            menu?.querySelector(
                `a[href="${CSS.escape(routes.profile.account)}"]`,
            )?.textContent,
        ).toBe('Account');
        expect(
            [...(menu?.querySelectorAll('section') ?? [])].map((group) =>
                group.getAttribute('aria-label'),
            ),
        ).toEqual(['Werkruimte', 'Trading', 'Fitness', 'Beheer']);
    });

    it('opens the search from the menu of a phone', async () => {
        await render(Locale.English, { isPhone: true });
        act(() =>
            container
                .querySelector<HTMLButtonElement>(
                    ':scope header [aria-label="Open navigation"]',
                )
                ?.click(),
        );
        await shown('[role="dialog"]');
        act(() =>
            [
                ...document.querySelectorAll<HTMLButtonElement>(
                    '[role="dialog"] button',
                ),
            ]
                .find((button) => button.textContent === 'Search')
                ?.click(),
        );
        await shown('[cmdk-input]');
    });

    it('opens shortcut help outside text fields and lists distinct keys', async () => {
        await render(Locale.English);
        const input = document.createElement('input');
        container.append(input);
        const help = () =>
            new KeyboardEvent('keydown', { key: '?', bubbles: true });
        act(() => {
            input.dispatchEvent(help());
        });
        expect(document.querySelector('[role=dialog]')).toBeNull();
        act(() => {
            window.dispatchEvent(help());
        });
        await shown('[role=dialog]');
        const dialog = document.querySelector('[role=dialog]');
        expect(dialog?.textContent).toContain('Keyboard shortcuts');
        const keys = [
            ...document.querySelectorAll('[role=dialog] [data-slot=kbd-group]'),
        ].map((group) => group.textContent);
        expect(keys).toContain('GthenD');
        expect(new Set(keys).size).toBe(keys.length);
    });

    it('turns off character shortcuts while keeping modified help available', async () => {
        await render(Locale.English);
        const press = (key: string, ctrlKey = false) =>
            act(() => {
                window.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key,
                        ctrlKey,
                        bubbles: true,
                    }),
                );
            });
        press('?');
        await shown('[role=switch]');
        const toggle = () =>
            act(() => {
                document
                    .querySelector<HTMLButtonElement>('[role=switch]')
                    ?.click();
            });
        toggle();
        expect(
            document
                .querySelector('[role=switch]')
                ?.getAttribute('aria-checked'),
        ).toBe('false');
        act(() =>
            document
                .querySelector<HTMLButtonElement>('[data-slot=dialog-close]')
                ?.click(),
        );
        await gone('[role=dialog]');
        press('?');
        expect(document.querySelector('[role=dialog]')).toBeNull();
        press('/', true);
        await shown('[role=switch]');
        expect(
            document
                .querySelector('[role=switch]')
                ?.getAttribute('aria-checked'),
        ).toBe('false');
        toggle();
    });
    it('opens the search with the keyboard and closes it again', async () => {
        await render(Locale.English);
        await pressShortcut();
        await shown('[cmdk-input]');
        await pressShortcut();
        await gone('[cmdk-input]');
    });

    it('closes the search on another page, and opens it there with one press', async () => {
        await render(Locale.English);
        await pressShortcut();
        await shown('[cmdk-input]');
        await goTo(routes.profile.index, false);
        await gone('[cmdk-input]');
        await goTo(LIFTING_SETTINGS, false);
        expect(document.querySelector('[cmdk-input]')).toBeNull();
        await pressShortcut();
        await shown('[cmdk-input]');
    });

    it('closes the account menu on another page', async () => {
        await render(Locale.English);
        const trigger = container.querySelector(
            ':scope [data-sidebar="footer"] button',
        );
        act(() => {
            trigger?.dispatchEvent(
                new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }),
            );
        });
        await shown('[role="menu"]');
        const menu = document.querySelector('[role="menu"]');
        expect(menu?.textContent).not.toContain('View site');
        expect(menu?.textContent).not.toContain(ROOT_USER.email);
        expect(container.textContent).not.toContain(ROOT_USER.email);
        expect(
            container.querySelector('[data-sidebar="header"]')?.textContent,
        ).not.toContain('sadra.nl');
        expect(
            container
                .querySelector('header a[aria-label="View site"]')
                ?.getAttribute('href'),
        ).toBe(routes.home);
        for (const label of [
            'Language',
            'Theme',
            'Keyboard shortcuts',
            'Log out',
        ])
            expect(menu?.textContent).toContain(label);
        await goTo(routes.profile.index, false);
        await gone('[role="menu"]');
    });

    it('closes the menu of a phone on another page, and opens it there with one press', async () => {
        const openMenu = () =>
            act(() =>
                container
                    .querySelector<HTMLButtonElement>(
                        ':scope header [aria-label="Open navigation"]',
                    )
                    ?.click(),
            );
        await render(Locale.English, { isPhone: true });
        openMenu();
        await shown('[role="dialog"]');
        await goTo(routes.profile.index, true);
        await gone('[role="dialog"]');
        openMenu();
        await shown('[role="dialog"]');
    });

    it('does not open the search on a covered page', async () => {
        await render(Locale.English);
        coverPage();
        const event = new KeyboardEvent('keydown', {
            cancelable: true,
            ctrlKey: true,
            key: 'k',
        });
        window.dispatchEvent(event);
        uncoverPage();
        expect(event.defaultPrevented).toBe(false);
    });

    it('names the keys of the computer in use', async () => {
        const agent = vi.spyOn(navigator, 'userAgent', 'get');
        agent.mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
        await render(Locale.English);
        expect(container.querySelector('kbd')?.textContent).toBe('Ctrl K');
        agent.mockRestore();
    });

    it('ends the path with the item a page names', async () => {
        navigation.pathname = routes.propCalculator.accounts.detail('one');
        await render(Locale.English);
        expect(pathInTopbar()).toBe('Prop accounts');
        const release = { current: vi.fn<() => void>() as () => void };
        act(() => {
            release.current = publishCrumb({
                name: 'Edit',
                parent: {
                    href: routes.propCalculator.accounts.detail('one'),
                    name: 'Rapid 01',
                },
            });
        });
        expect(pathInTopbar()).toBe('Prop accountsRapid 01Edit');
        act(() => release.current());
        expect(pathInTopbar()).toBe('Prop accounts');
    });

    it('names the history as the list a workout belongs to', async () => {
        navigation.pathname = routes.lifting.workout('one');
        await render(Locale.English);
        expect(container.querySelector(':scope header nav')?.textContent).toBe(
            'Lifting trackerHistory',
        );
    });

    it('opens the tool of the page and marks the page inside it', async () => {
        navigation.pathname = routes.accounting.rules;
        await render(Locale.English);
        const current = [
            ...container.querySelectorAll(
                ':scope [data-sidebar] [aria-current="page"]',
            ),
        ];
        expect(current.map((link) => link.textContent)).toEqual([
            'Booking rules',
        ]);
        expect(container.querySelector('header')?.textContent).toBe(
            'AccountingBooking rulesView site',
        );
    });

    it('opens and closes the pages of another tool without leaving the page', async () => {
        navigation.pathname = routes.profile.index;
        await render(Locale.English);
        expect(container.querySelector('header')?.textContent).toBe(
            'OverviewView site',
        );
        const toggle = container.querySelector<HTMLButtonElement>(
            ':scope [aria-label="Pages of Trade checklist"]',
        );
        const pages = () =>
            [
                ...container.querySelectorAll(
                    ':scope [data-sidebar="menu-sub-button"]',
                ),
            ].map((link) => link.textContent);
        expect(pages()).toEqual([]);
        act(() => toggle?.click());
        expect(pages()).toEqual([
            'Journal',
            'Analytics',
            'Calendar',
            'Pre-market prep',
            'Trading plans',
        ]);
        act(() => toggle?.click());
        expect(pages()).toEqual([]);
    });

    it('offers a visitor the login instead of an account that never loads', async () => {
        navigation.pathname = routes.propCalculator.simulator;
        await render(Locale.English, { user: null });
        const login = container.querySelector(
            `a[href="${CSS.escape(routes.auth.login)}"]`,
        );
        expect(login?.textContent).toBe('Log in');
        expect(container.querySelector('[aria-busy="true"]')).toBeNull();
        expect(navigationLinks()).not.toContain('Accounting');
    });

    it('shows a visitor a lock behind every tool that needs an account, and nobody else', async () => {
        const lockedTools = () =>
            [...container.querySelectorAll('a')]
                .filter((link) => link.querySelector(LOCK) !== null)
                .map((link) => link.getAttribute('href'));
        navigation.pathname = routes.propCalculator.simulator;
        await render(Locale.English, { user: null });
        expect(lockedTools()).toContain(routes.profile.index);
        expect(lockedTools()).toContain(routes.propCalculator.accounts.index);
        expect(lockedTools()).not.toContain(routes.propCalculator.index);
        expect(
            container.querySelector(
                `a[href="${CSS.escape(routes.auth.signup)}"]`,
            )?.textContent,
        ).toBe('Sign up');
    });

    it('locks nothing for somebody who is logged in', async () => {
        await render(Locale.English);
        expect(container.querySelector(LOCK)).toBeNull();
    });

    it('offers a visitor Log in on the phone, not Account or Log out', async () => {
        navigation.pathname = routes.propCalculator.simulator;
        await render(Locale.English, { isPhone: true, user: null });
        act(() =>
            container
                .querySelector<HTMLButtonElement>(
                    ':scope header [aria-label="Open navigation"]',
                )
                ?.click(),
        );
        await shown('[role="dialog"]');
        const menu = document.querySelector('[role="dialog"]');
        expect(
            menu?.querySelector(`a[href="${CSS.escape(routes.auth.login)}"]`)
                ?.textContent,
        ).toBe('Log in');
        expect(menu?.textContent).not.toContain('Log out');
        expect(
            menu?.querySelector(
                `a[href="${CSS.escape(routes.profile.account)}"]`,
            ),
        ).toBeNull();
    });
});
