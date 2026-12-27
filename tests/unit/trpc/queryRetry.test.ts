import { TRPCClientError } from '@trpc/client';
import { TRPCError } from '@trpc/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '~/trpc/query-client';

async function attemptsFor(error: Error): Promise<number> {
    let attempts = 0;
    const client = createQueryClient();
    const retry = client.getDefaultOptions().queries?.retry;
    await expect(
        client.query({
            queryFn: () => {
                attempts += 1;
                return Promise.reject(error);
            },
            queryKey: ['retry'],
            ...(retry !== undefined && { retry }),
            retryDelay: 0,
        }),
    ).rejects.toBe(error);
    return attempts;
}

function failureOf(httpStatus: number) {
    return TRPCClientError.from({
        error: { code: -32_600, data: { httpStatus }, message: 'failed' },
    });
}

describe('query retries', () => {
    beforeEach(() => {
        vi.stubGlobal('window', {});
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it.each([400, 401, 403, 404, 412])(
        'never repeats a request the server refused for good (%d)',
        async (status) => {
            expect(await attemptsFor(failureOf(status))).toBe(1);
        },
    );

    it.each([408, 429, 500, 503])(
        'repeats a request that may succeed later (%d)',
        async (status) => {
            expect(await attemptsFor(failureOf(status))).toBe(4);
        },
    );

    it('repeats a request that never reached the server', async () => {
        expect(await attemptsFor(new Error('offline'))).toBe(4);
    });
});

describe('query retries on the server', () => {
    it('never hold back a page for a read that failed', async () => {
        const failure = new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
        expect(await attemptsFor(failure)).toBe(1);
    });
});
