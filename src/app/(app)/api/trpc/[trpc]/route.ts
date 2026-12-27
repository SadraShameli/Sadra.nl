import type { NextRequest } from 'next/server';

import { fetchRequestHandler } from '@trpc/server/adapters/fetch';

import { PAGE_OWNER_HEADER, sessionForPage } from '~/lib/auth/pageOwner';
import { auth } from '~/lib/auth/server';
import { captureError } from '~/lib/observability/logger';
import { nameMember } from '~/lib/observability/serverReports';
import { isFault } from '~/server/api/callerError';
import { appRouter } from '~/server/api/root';
import { createTRPCContext } from '~/server/api/trpc';

const createContext = async ({ headers, method }: NextRequest) => {
    return createTRPCContext({
        headers,
        readSession: async () => {
            const session = sessionForPage(
                await auth.api.getSession({
                    headers,
                    query: { disableRefresh: method === 'GET' },
                }),
                headers.get(PAGE_OWNER_HEADER),
            );
            if (session !== null) await nameMember(session.user.id);
            return session;
        },
    });
};

const handler = (request: NextRequest) =>
    fetchRequestHandler({
        createContext: () => createContext(request),
        endpoint: '/api/trpc',
        onError: ({ ctx, error, path }) => {
            if (!isFault(error)) return;
            const place = ctx === undefined ? undefined : path;
            captureError(error, { tag: `trpc.${place ?? 'context'}` });
        },
        req: request,
        responseMeta: () => ({
            headers: new Headers({ 'Cache-Control': 'private, no-store' }),
        }),
        router: appRouter,
    });

export { handler as GET, handler as POST };
