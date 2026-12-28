import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ROLE } from '~/lib/auth/roles';
import {
    loginRedirectFor,
    loginRedirectForPage,
} from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';

const harness = vi.hoisted(() => ({ readSession: vi.fn() }));

vi.mock('~/lib/auth/session', () => ({ readSession: harness.readSession }));
vi.mock('~/lib/auth/server', () => ({}));
vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));

const { requireAdminUser } = await import('~/lib/auth/guards');

const LOGIN = loginRedirectFor(routes.profile.users);
const NOT_FOUND = { digest: 'NEXT_HTTP_ERROR_FALLBACK;404' };

function signInAs(role: null | string) {
    const user = { email: 'member@example.test', id: 'member', role };
    harness.readSession.mockResolvedValue({ user });
    return user;
}

describe('requireAdminUser', () => {
    beforeEach(() => {
        harness.readSession.mockReset();
    });

    it.each([ROLE.USER, null, 'unknown'])(
        'shows the not-found page to role %s',
        async (role) => {
            signInAs(role);
            await expect(requireAdminUser(LOGIN)).rejects.toMatchObject(
                NOT_FOUND,
            );
        },
    );

    it.each([ROLE.ADMIN, ROLE.ROOT])('lets role %s in', async (role) => {
        const user = signInAs(role);
        await expect(requireAdminUser(LOGIN)).resolves.toBe(user);
    });

    it('sends a signed-out visitor to the login page and remembers the page', async () => {
        harness.readSession.mockResolvedValue(null);
        await expect(requireAdminUser(LOGIN)).rejects.toHaveProperty(
            'digest',
            `NEXT_REDIRECT;replace;${LOGIN};307;`,
        );
    });
});

describe('loginRedirectForPage', () => {
    it('keeps the query of the page, with every value of a repeated name', () => {
        const login = new URL(
            loginRedirectForPage(routes.tradeChecklist.journal, {
                grade: ['A', 'B'],
                plan: undefined,
                q: 'gap & go',
            }),
            'https://site.test',
        );
        expect(login.searchParams.get('callbackUrl')).toBe(
            `${routes.tradeChecklist.journal}?grade=A&grade=B&q=gap+%26+go`,
        );
    });
});
