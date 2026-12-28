import {
    QueryClient,
    QueryClientProvider,
    useMutation,
} from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { usePendingInputs } from '~/trpc/usePendingInputs';

const MUTATION_KEY = ['goal', 'delete'];
const PROCEDURE = {
    mutationKey: () => MUTATION_KEY,
    '~types': { input: { id: '' } },
};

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

it('knows a change while it runs and forgets it when it is refused', async () => {
    const answers = new Map([
        ['a', Promise.withResolvers<null>()],
        ['b', Promise.withResolvers<null>()],
    ]);

    function Goals() {
        const { mutate } = useMutation({
            mutationFn: ({ id }: { id: string }) =>
                answers.get(id)?.promise ?? Promise.resolve(null),
            mutationKey: MUTATION_KEY,
        });
        const pending = usePendingInputs(PROCEDURE);
        return (
            <>
                {['a', 'b'].map((id) => (
                    <button key={id} onClick={() => mutate({ id })} />
                ))}
                <p>{pending.map(({ id }) => id).join(',')}</p>
            </>
        );
    }

    act(() =>
        root.render(
            <QueryClientProvider client={new QueryClient()}>
                <Goals />
            </QueryClientProvider>,
        ),
    );
    await act(async () => {
        for (const button of container.querySelectorAll('button'))
            button.click();
        await Promise.resolve();
    });
    await vi.waitFor(() => expect(container.textContent).toBe('a,b'));

    await act(async () => {
        answers.get('a')?.reject(new Error('refused'));
        await Promise.resolve();
    });
    await vi.waitFor(() => expect(container.textContent).toBe('b'));
});
