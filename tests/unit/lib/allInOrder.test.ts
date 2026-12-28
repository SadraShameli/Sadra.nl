import { expect, it, vi } from 'vitest';

import { allInOrder } from '~/lib/allInOrder';

it('gives the answers in the order of the questions', async () => {
    const slow = Promise.withResolvers<string>();
    const answers = allInOrder([slow.promise, Promise.resolve(2)]);
    slow.resolve('first');
    await expect(answers).resolves.toEqual(['first', 2]);
});

it('throws the first refusal of the list, not the fastest', async () => {
    const slow = Promise.withResolvers<never>();
    const answers = allInOrder([
        slow.promise,
        Promise.reject(new Error('fastest')),
    ]);
    slow.reject(new Error('first'));
    await expect(answers).rejects.toThrow('first');
});

it('waits for everything before it refuses', async () => {
    const running = Promise.withResolvers<string>();
    const onRefusal = vi.fn();
    const answers = allInOrder([
        Promise.reject(new Error('refused')),
        running.promise,
    ]).catch(onRefusal);
    await new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
    expect(onRefusal).not.toHaveBeenCalled();
    running.resolve('done');
    await answers;
    expect(onRefusal).toHaveBeenCalledOnce();
});
