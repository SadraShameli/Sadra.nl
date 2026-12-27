import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { SyncedAccountMenu } from '~/app/[locale]/(app)/_components/SyncedAccountMenu';

vi.mock('~/app/[locale]/(app)/_components/AccountMenu', () => ({
    AccountMenu: ({ signedIn }: { readonly signedIn: boolean }) =>
        signedIn ? 'profile' : 'login',
}));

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
