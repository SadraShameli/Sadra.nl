import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { lazyPartsLoaded } from '~tests/stubs/lazyParts';

import { SiteHeader } from '~/app/[locale]/(app)/_components/SiteHeader';
import { NavigationBlockerProvider } from '~/components/NavigationBlocker';
import {
    keepPresses,
    MISSING_PART_ID,
    PRESSES_READY,
} from '~/lib/site/keepPresses';
import { routes } from '~/lib/site/routes';

const auth = vi.hoisted(() => ({
    getServerSession: vi.fn<() => Promise<unknown>>(),
}));

vi.mock('~/app/[locale]/(app)/_components/Navbar', () => ({
    default: ({ accountMenu }: { readonly accountMenu: ReactNode }) =>
        accountMenu,
}));
vi.mock('~/lib/auth/client', () => ({ authClient: { signOut: vi.fn() } }));
vi.mock('~/lib/auth/server', () => ({
    getServerSession: auth.getServerSession,
    SESSION_UPDATE_INTERVAL_SECONDS: 60,
}));
vi.mock('~/lib/auth/session', () => ({
    readSession: () => Promise.resolve(null),
}));
vi.mock('next/navigation', () => ({
    usePathname: () => routes.contact,
    useRouter: () => ({ push: vi.fn() }),
}));

afterEach(() => {
    document.body.replaceChildren();
    localStorage.clear();
    window.history.replaceState(null, '', routes.home);
    vi.unstubAllGlobals();
});

function accountButton(): Element | null {
    return document.querySelector('.app-shell__account-menu');
}

function pressEarly(button: Element | null): void {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'isTrusted', { value: true });
    button?.dispatchEvent(event);
}

it('keeps an early press on the account menu while the session is still read', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => ({
        addEventListener: vi.fn(),
        addListener: vi.fn(),
        matches: false,
        removeEventListener: vi.fn(),
        removeListener: vi.fn(),
    }));
    window.history.replaceState(null, '', routes.contact);
    const session = Promise.withResolvers<unknown>();
    auth.getServerSession.mockReturnValue(session.promise);
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    keepPresses(PRESSES_READY, MISSING_PART_ID);
    await act(async () => {
        root.render(
            <QueryClientProvider client={new QueryClient()}>
                <ThemeProvider attribute="class" defaultTheme="dark">
                    <NavigationBlockerProvider>
                        <SiteHeader />
                    </NavigationBlockerProvider>
                </ThemeProvider>
            </QueryClientProvider>,
        );
        await Promise.resolve();
    });
    const button = accountButton();
    expect(button).not.toBeNull();
    pressEarly(button);
    await act(async () => {
        session.resolve({
            session: { updatedAt: new Date() },
            user: { id: 'user' },
        });
        await session.promise;
    });
    expect(accountButton()).toBe(button);
    await act(async () => {
        document.dispatchEvent(new Event(PRESSES_READY));
        await Promise.resolve();
    });
    await lazyPartsLoaded();
    expect(
        document.querySelector('[role="menuitem"]')?.getAttribute('href'),
    ).toBe(routes.profile.index);
    act(() => root.unmount());
});
