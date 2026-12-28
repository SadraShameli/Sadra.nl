import type { TRPCLink } from '@trpc/client';
import { tap } from '@trpc/server/observable';

import { tellRefusedLogin } from '~/lib/auth/refusedLogin';
import type { AppRouter } from '~/server/api/root';

export const refusedLoginLink: TRPCLink<AppRouter> =
    () =>
    ({ next, op }) =>
        next(op).pipe(
            tap({
                error: ({ data }) => {
                    if (data?.code === 'UNAUTHORIZED') tellRefusedLogin();
                },
            }),
        );
