import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { SyncedAccountMenu } from '~/app/[locale]/(app)/_components/SyncedAccountMenu';

vi.mock('~/lib/observability/browserReports', () => ({
    reportError: reports.reportError,
}));
vi.mock('~/app/[locale]/(app)/_components/AccountMenu', () => ({
    AccountMenu: ({ signedIn }: { readonly signedIn: boolean }) =>
        signedIn ? 'profile' : 'login',
}));

const reports = vi.hoisted(() => ({ reportError: vi.fn() }));

const router = {
    back: vi.fn(),
    bfcacheId: 'visit',
    forward: vi.fn(),
    prefetch: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
};

const FIGURES_KEY = 'propAccounts.lastFigures.v1';

it.each([
    ['removes the stored figures once nobody is logged in', null, null],
    ['keeps them for somebody who is logged in', 'user', '[]'],
])('%s', async (_name, userId, expected) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    localStorage.setItem(FIGURES_KEY, '[]');
    const session = Promise.withResolvers<{
        refreshAt: null;
        userId: null | string;
    }>();
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () => {
        root.render(<SyncedAccountMenu session={session.promise} />);
        await Promise.resolve();
    });
    expect(container.textContent).toBe('login');
    expect(localStorage.getItem(FIGURES_KEY)).toBe('[]');
    await act(async () => {
        session.resolve({ refreshAt: null, userId });
        await session.promise;
    });
    expect(container.textContent).toBe(userId === null ? 'login' : 'profile');
    expect(localStorage.getItem(FIGURES_KEY)).toBe(expected);
    act(() => root.unmount());
    localStorage.clear();
    vi.unstubAllGlobals();
});

it('keeps the menu and the stored figures when the session cannot be read', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onError = vi.spyOn(console, 'error').mockReturnValue(undefined);
    localStorage.setItem(FIGURES_KEY, '[]');
    const failure = new Error('The database is away.');
    const session = Promise.reject<never>(failure);
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () => {
        root.render(
            <AppRouterContext value={router}>
                <SyncedAccountMenu session={session} />
            </AppRouterContext>,
        );
        await Promise.allSettled([session]);
    });
    expect(container.textContent).toBe('login');
    expect(localStorage.getItem(FIGURES_KEY)).toBe('[]');
    expect(reports.reportError).toHaveBeenCalledExactlyOnceWith(failure);
    expect(router.refresh).not.toHaveBeenCalled();
    await act(async () => {
        window.dispatchEvent(new Event('online'));
        await Promise.allSettled([session]);
    });
    expect(router.refresh).toHaveBeenCalledOnce();
    act(() => root.unmount());
    onError.mockRestore();
    localStorage.clear();
    vi.unstubAllGlobals();
});
