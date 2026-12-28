import 'server-only';
import {
    dehydrate,
    HydrationBoundary,
    type QueryExecuteOptions,
    type QueryKey,
} from '@tanstack/react-query';
import { TRPCError } from '@trpc/server';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import { headers } from 'next/headers';
import { connection } from 'next/server';
import { cache, type ReactNode } from 'react';

import { ContentOwnerMark } from '~/lib/auth/ContentOwnerMark';
import { getServerSession } from '~/lib/auth/server';
import { captureError } from '~/lib/observability/logger';
import { isFault } from '~/server/api/callerError';
import { appRouter, createCaller } from '~/server/api/root';
import { createTRPCContext } from '~/server/api/trpc';

import { createQueryClient } from './query-client';

const createContext = cache(async () => {
    await connection();
    const heads = new Headers(await headers());
    heads.set('x-trpc-source', 'rsc');

    return createTRPCContext({
        headers: heads,
        readSession: getServerSession,
    });
});

const getQueryClient = cache(createQueryClient);

export const caller = createCaller(createContext);

export const trpc = createTRPCOptionsProxy({
    ctx: createContext,
    queryClient: getQueryClient,
    router: appRouter,
});

export async function HydrateClient(properties: { children: ReactNode }) {
    const session = await getServerSession();
    return (
        <HydrationBoundary state={dehydrate(getQueryClient())}>
            {session !== null && <ContentOwnerMark userId={session.user.id} />}
            {properties.children}
        </HydrationBoundary>
    );
}

export function load<
    TQueryFnData,
    TError,
    TData,
    TQueryData,
    TQueryKey extends QueryKey,
>(
    options: QueryExecuteOptions<
        TQueryFnData,
        TError,
        TData,
        TQueryData,
        TQueryKey
    >,
): Promise<TData> {
    return getQueryClient().query(options);
}

export async function prefetch<
    TQueryFnData,
    TError,
    TData,
    TQueryData,
    TQueryKey extends QueryKey,
>(
    options: QueryExecuteOptions<
        TQueryFnData,
        TError,
        TData,
        TQueryData,
        TQueryKey
    >,
): Promise<void> {
    const [outcome] = await Promise.allSettled([load(options)]);
    if (outcome.status === 'fulfilled') return;
    const failure: unknown = outcome.reason;
    if (failure instanceof TRPCError && isFault(failure)) {
        captureError(failure, { tag: 'trpc.prefetch' });
    }
}
