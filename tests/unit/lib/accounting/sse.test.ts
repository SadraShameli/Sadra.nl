import { DrizzleQueryError } from 'drizzle-orm/errors';
import { expect, it, vi } from 'vitest';

import { asSseResponse } from '~/lib/accounting/sse';

const after = vi.hoisted(() => vi.fn<(task: Promise<unknown>) => void>());

vi.mock('next/server', () => ({ after }));
vi.mock('server-only', () => ({}));
vi.mock('~/lib/observability/logger', () => ({ captureError: vi.fn() }));

const SEALED_SECRET = 'sealed0secret0that0must0not0leak';

const failingRun: AsyncIterable<never> = {
    [Symbol.asyncIterator]: () => ({
        next: () =>
            Promise.reject(
                new DrizzleQueryError(
                    'update "sadranl_accounting_importer_credential" set "ciphertext" = $1',
                    [SEALED_SECRET],
                    new Error('canceling statement due to statement timeout'),
                ),
            ),
    }),
};

it('streams a failed query to the browser without its bound parameters', async () => {
    const body = await asSseResponse(failingRun).text();

    expect(body).toContain('event: error');
    expect(body).toContain('accounting.unexpected');
    expect(body).not.toContain('Failed query');
    expect(body).not.toContain(SEALED_SECRET);
});

it('finishes the run when the browser stops listening', async () => {
    const { promise: isListening, resolve: stopListening } =
        Promise.withResolvers<null>();
    const { promise: finished, resolve: finish } =
        Promise.withResolvers<string>();
    async function* run(): AsyncGenerator<string> {
        yield 'posting';
        await isListening;
        yield 'posted';
        yield 'progress';
        finish('status saved');
    }
    const reader = asSseResponse(run()).body?.getReader();
    await reader?.read();
    await reader?.cancel();
    stopListening(null);

    expect(
        await Promise.race([
            finished,
            new Promise((resolve) => setTimeout(resolve, 200)),
        ]),
    ).toBe('status saved');
});

it('lets the server wait for a run that nobody listens to any more', async () => {
    after.mockClear();
    const { promise: isPosted, resolve: post } = Promise.withResolvers<null>();
    async function* run(): AsyncGenerator<string> {
        yield 'posting';
        await isPosted;
        yield 'posted';
    }
    const reader = asSseResponse(run()).body?.getReader();
    const ended = vi.fn<() => void>();
    const waiting = after.mock.calls[0]?.[0].then(ended);
    await reader?.read();
    await reader?.cancel();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(ended).not.toHaveBeenCalled();
    post(null);
    await waiting;
    expect(ended).toHaveBeenCalledOnce();
});

it('lets the server go on once a run has failed', async () => {
    after.mockClear();
    await asSseResponse(failingRun).text();
    await expect(after.mock.calls[0]?.[0]).resolves.toBeNull();
});
