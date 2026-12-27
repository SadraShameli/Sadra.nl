import { afterEach, expect, it, vi } from 'vitest';

import { authClient } from '~/lib/auth/client';
import { onRefusedLogin } from '~/lib/auth/refusedLogin';

const lifetime = new AbortController();

afterEach(() => {
    lifetime.abort();
    vi.unstubAllGlobals();
});

it('tells when the server knows no login for a change of the account', async () => {
    const told = vi.fn();
    onRefusedLogin(told, lifetime.signal);
    const answer = vi.fn<() => Promise<Response>>();
    vi.stubGlobal('fetch', answer);
    answer.mockResolvedValue(Response.json({ code: 'X' }, { status: 400 }));
    await authClient.updateUser({ name: 'Ada' });
    expect(told).not.toHaveBeenCalled();
    answer.mockResolvedValue(Response.json({ code: 'X' }, { status: 401 }));
    const { error } = await authClient.updateUser({ name: 'Ada' });
    expect(error?.status).toBe(401);
    expect(told).toHaveBeenCalledOnce();
});
