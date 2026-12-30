import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, unmountAll } from '~tests/unit/app/auth/authScreen';
import { spokenText } from '~tests/unit/components/spokenText';

import {
    DashboardAccountMenu,
    DashboardAccountMenuSkeleton,
} from '~/app/[locale]/(dashboard)/_components/DashboardAccountMenu';
import { SidebarProvider } from '~/components/ui/sidebar';
import { ROLE } from '~/lib/auth/roles';

vi.mock('~/lib/auth/useSignOut', () => ({
    useSignOut: () => ({
        isPending: false,
        label: 'Log out',
        signOut: vi.fn(),
    }),
}));

const NORA = {
    email: 'nora@example.test',
    name: 'Nora',
    role: ROLE.USER,
    shownSession: { refreshAt: null, userId: 'nora' },
};

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});

afterEach(async () => {
    await unmountAll();
    vi.unstubAllGlobals();
});

it.each([' ', NORA.email])(
    'keeps the email private when the name is %s',
    async (name) => {
        const user = { ...NORA, name };
        await render(
            <SidebarProvider>
                <DashboardAccountMenu user={user} />
            </SidebarProvider>,
        );
        expect(spokenText(document.querySelector('button'))).toBe(
            'Account menu for Account',
        );
    },
);

it('holds the place of the account with the same row', async () => {
    await render(
        <SidebarProvider>
            <DashboardAccountMenu user={NORA} />
            <DashboardAccountMenuSkeleton />
        </SidebarProvider>,
    );
    const [known, pending] = [
        ...document.querySelectorAll('[data-slot="avatar"]'),
    ].map((avatar) => avatar.parentElement);
    expect(pending?.textContent).toBe('');
    expect(pending?.children.length).toBe(known?.children.length);
    expect(pending?.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(1);
});
