import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveServerTree } from '~tests/unit/app/resolveServerTree';

import { SignedInData } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/SignedInData';

const TOKEN = 'secret-session-token';

const { readSession } = vi.hoisted(() => ({ readSession: vi.fn() }));

vi.mock('~/lib/auth/server', () => ({ getServerSession: readSession }));
vi.mock('~/trpc/server', () => ({
    HydrateClient: ({ children }: { children: ReactNode }) => children,
}));
vi.mock(
    '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/SessionHydrator',
    () => ({
        SessionHydrator: ({ session }: { session: unknown }) =>
            JSON.stringify(session),
    }),
);

async function markup(load?: () => Promise<unknown>): Promise<string> {
    return renderToStaticMarkup(
        await resolveServerTree(
            SignedInData(load === undefined ? {} : { load }),
        ),
    );
}

beforeEach(() => {
    readSession.mockReset();
});

describe('the session handed to the calculator in the page itself', () => {
    it('names the user and leaves the session token on the server', async () => {
        readSession.mockResolvedValue({
            session: { id: 'session-1', token: TOKEN },
            user: { id: 'user-1' },
        });
        const load = vi.fn(() => Promise.resolve());
        const html = await markup(load);
        expect(html).toContain('user-1');
        expect(html).not.toContain(TOKEN);
        expect(load).toHaveBeenCalledOnce();
    });

    it('reads nothing for a visitor and says that there is no session', async () => {
        readSession.mockResolvedValue(null);
        const load = vi.fn(() => Promise.resolve());
        expect(await markup(load)).toBe('null');
        expect(load).not.toHaveBeenCalled();
    });
});
