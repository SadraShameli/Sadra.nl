import {
    dehydrate,
    QueryClient,
    QueryClientProvider,
    useQuery,
} from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PageData } from '~/trpc/PageData';

const KEY = ['accounts'];
const MINUTE_MS = 60_000;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

function stateWith(value: string) {
    const server = new QueryClient();
    server.setQueryData(KEY, value);
    return dehydrate(server);
}

it('shows what the server sent and does not ask for it once more', async () => {
    const ask = vi.fn(() => Promise.resolve('asked again'));
    const client = new QueryClient({
        defaultOptions: { queries: { staleTime: MINUTE_MS / 2 } },
    });
    client.setQueryData(KEY, 'old', { updatedAt: Date.now() - MINUTE_MS });

    function Accounts() {
        const { data } = useQuery({ queryFn: ask, queryKey: KEY });
        return <p>{data}</p>;
    }

    await act(async () => {
        root.render(
            <QueryClientProvider client={client}>
                <PageData state={stateWith('new')}>
                    <Accounts />
                </PageData>
            </QueryClientProvider>,
        );
        await Promise.resolve();
    });

    expect(container.textContent).toBe('new');
    expect(ask).not.toHaveBeenCalled();
});
