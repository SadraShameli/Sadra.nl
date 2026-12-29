import { beforeEach, expect, it, vi } from 'vitest';

import { GET, POST } from '~/app/api/auth/[...all]/route';
import { PAGE_OWNER_HEADER } from '~/lib/auth/pageOwner';

const { answered, getSession, nameMember } = vi.hoisted(() => ({
    answered: vi.fn(() => Promise.resolve(new Response('answered'))),
    getSession: vi.fn(() => Promise.resolve({ user: { id: 'user-b' } })),
    nameMember: vi.fn(),
}));

vi.mock('better-auth/next-js', () => ({
    toNextJsHandler: () => ({ GET: answered, POST: answered }),
}));
vi.mock('~/lib/auth/server', () => ({ auth: { api: { getSession } } }));
vi.mock('~/lib/observability/serverReports', () => ({ nameMember }));

const requestTo = (path: string, owner?: string) =>
    new Request(`https://example.test/api/auth${path}`, {
        headers: owner === undefined ? {} : { [PAGE_OWNER_HEADER]: owner },
    });

beforeEach(() => vi.clearAllMocks());

it.each([
    ['signing out', POST, '/sign-out'],
    ['reading the users', GET, '/admin/list-users'],
])('refuses %s from a page of somebody else', async (_name, ask, path) => {
    expect((await ask(requestTo(path, 'user-a'))).status).toBe(401);
    expect(answered).not.toHaveBeenCalled();
});

it.each([
    ['the owner', POST, '/sign-out', 'user-b'],
    ['a page that names nobody', POST, '/sign-in/email', undefined],
    ['the question who is logged in', GET, '/get-session', 'user-a'],
])('answers %s', async (_name, ask, path, owner) => {
    expect((await ask(requestTo(path, owner))).status).toBe(200);
    expect(answered).toHaveBeenCalledOnce();
});

it('names the account that asks in reports', async () => {
    await POST(requestTo('/sign-out', 'user-b'));
    expect(nameMember).toHaveBeenCalledExactlyOnceWith('user-b');
});

it('hands the login library the address it read itself', async () => {
    await POST(
        new Request('https://example.test/api/auth/sign-in/email', {
            headers: {
                'x-forwarded-for': '198.51.100.1, 192.0.2.7, 172.64.0.1',
                'x-visitor-address': '198.51.100.1',
            },
        }),
    );
    const [[request]] = answered.mock.calls as unknown as [[Request]];
    expect(request.headers.get('x-visitor-address')).toBe('192.0.2.7');
});
