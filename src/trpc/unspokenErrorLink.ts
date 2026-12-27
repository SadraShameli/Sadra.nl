import type { TRPCLink } from '@trpc/client';

import { tap } from '@trpc/server/observable';

import type { AppRouter } from '~/server/api/root';

export const unspokenErrorLink: TRPCLink<AppRouter> =
    () =>
    ({ next, op }) =>
        next(op).pipe(
            tap({
                error: (error) => {
                    Object.assign(error, { detail: op.path });
                },
            }),
        );
