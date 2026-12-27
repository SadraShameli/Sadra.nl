import { createTRPCClient, httpLink, routerType } from '@trpc/client';
import SuperJSON from 'superjson';
import { afterEach, expect, it, vi } from 'vitest';

import type { AppRouter } from '~/server/api/root';

import { onRefusedLogin } from '~/lib/auth/refusedLogin';
import { refusedLoginLink } from '~/trpc/refusedLoginLink';

const lifetime = new AbortController();

afterEach(() => lifetime.abort());

it('tells of a missing login only, and passes every refusal on', async () => {
    const told = vi.fn();
    onRefusedLogin(told, lifetime.signal);
    const askRefusedWith = (code: string, httpStatus: number) => {
        const error = SuperJSON.serialize({
            code: -32_001,
            data: { code, httpStatus },
            message: code,
        });
        const client = createTRPCClient({
            links: [
                refusedLoginLink,
                httpLink({
                    fetch: () =>
                        Promise.resolve(
                            Response.json({ error }, { status: httpStatus }),
                        ),
                    transformer: SuperJSON,
                    url: 'http://localhost/api/trpc',
                }),
            ],
            router: routerType<AppRouter>(),
        });
        return client.lifting.settings.get.query();
    };
    await expect(askRefusedWith('FORBIDDEN', 403)).rejects.toThrow('FORBIDDEN');
    expect(told).not.toHaveBeenCalled();
    await expect(askRefusedWith('UNAUTHORIZED', 401)).rejects.toThrow(
        'UNAUTHORIZED',
    );
    expect(told).toHaveBeenCalledOnce();
});
