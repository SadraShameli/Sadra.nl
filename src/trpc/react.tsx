'use client';

import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server';

import { QueryClientProvider } from '@tanstack/react-query';
import { createTRPCContext } from '@trpc/tanstack-react-query';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import type { AppRouter } from '~/server/api/root';

import { createBrowserClient } from './browserClient';
import { currentQueryClient } from './currentQueryClient';
import { createQueryClient } from './query-client';

const getQueryClient = () => {
    return typeof window === 'undefined'
        ? createQueryClient()
        : (currentQueryClient.current ??= createQueryClient());
};

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();
export type RouterInputs = inferRouterInputs<AppRouter>;
export type RouterOutputs = inferRouterOutputs<AppRouter>;

export const abortableQueryTransport = {
    abortOnUnmount: true,
    context: { isUnbatched: true },
};

export function TRPCReactProvider(properties: { children: React.ReactNode }) {
    const queryClient = getQueryClient();
    const unreachableText = useTranslations('errors.trpc')('unreachable');
    const trpcClient = useMemo(
        () => createBrowserClient(unreachableText),
        [unreachableText],
    );

    return (
        <QueryClientProvider client={queryClient}>
            <TRPCProvider queryClient={queryClient} trpcClient={trpcClient}>
                {properties.children}
            </TRPCProvider>
        </QueryClientProvider>
    );
}
