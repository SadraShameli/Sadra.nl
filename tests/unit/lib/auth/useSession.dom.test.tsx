import { QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SESSION_QUERY, useSession } from '~/lib/auth/useSession';
import { createQueryClient } from '~/trpc/query-client';

const USER = { user: { id: 'user-1', name: 'Sadra' } };

function ShownSession() {
    const { data, error, isPending } = useSession();
    if (isPending) return 'pending';
    if (error !== null) return 'failed';
    return data?.user.id ?? 'signed out';
}

describe('the session of a page that is already open', () => {
    let container: HTMLDivElement;
    let root: Root;
    const fetchSession = vi.fn<() => Promise<Response>>();

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.stubGlobal('fetch', fetchSession);
        fetchSession.mockReset();
        container = document.createElement('div');
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        vi.unstubAllGlobals();
    });

    function render(queryClient = createQueryClient()) {
        act(() =>
            root.render(
                <QueryClientProvider client={queryClient}>
                    <ShownSession />
                </QueryClientProvider>,
            ),
        );
    }

    async function shows(text: string) {
        await vi.waitFor(async () => {
            await act(() => Promise.resolve());
            expect(container.textContent).toBe(text);
        });
    }

    it('asks the server once and names the user', async () => {
        fetchSession.mockResolvedValue(Response.json(USER));
        render();
        expect(container.textContent).toBe('pending');
        await shows('user-1');
        expect(fetchSession).toHaveBeenCalledOnce();
    });

    it('uses the session that came with the page without a request', () => {
        const queryClient = createQueryClient();
        queryClient.setQueryData(SESSION_QUERY.queryKey, {
            user: { id: 'user-2' },
        });
        render(queryClient);
        expect(container.textContent).toBe('user-2');
        expect(fetchSession).not.toHaveBeenCalled();
    });

    it('says that the session is unknown when the server cannot be reached', async () => {
        fetchSession.mockRejectedValue(new TypeError('Failed to fetch'));
        render();
        await shows('failed');
    });
});
