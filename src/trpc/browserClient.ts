import {
    createTRPCClient,
    httpBatchStreamLink,
    httpLink,
    isTRPCClientError,
    loggerLink,
    routerType,
    splitLink,
} from '@trpc/client';
import SuperJSON from 'superjson';

import type { AppRouter } from '~/server/api/root';

import { isAbortError } from '~/lib/abort';
import { namePageOwner } from '~/lib/auth/pageOwner';
import { documentLocale } from '~/lib/i18n/documentLocale';
import { LOCALE_HEADER } from '~/lib/i18n/localeHeader';
import { apiRoutes } from '~/lib/site/routes';
import { getPublicSiteOrigin } from '~/lib/site/url';

import { refusedLoginLink } from './refusedLoginLink';
import { unreachableLink } from './unreachableLink';
import { unspokenErrorLink } from './unspokenErrorLink';

export function createBrowserClient(unreachableText: string) {
    const options = {
        headers: () =>
            namePageOwner(
                new Headers({
                    [LOCALE_HEADER]: documentLocale(),
                    'x-trpc-source': 'nextjs-react',
                }),
            ),
        transformer: SuperJSON,
        url: getBaseUrl() + apiRoutes.trpc,
    };
    const transport = splitLink<AppRouter>({
        condition: (operation) => operation.context.isUnbatched === true,
        false: httpBatchStreamLink(options),
        true: httpLink(options),
    });
    const logger = loggerLink<AppRouter>({
        enabled: (operation) => {
            const isExpectedAbort =
                operation.direction === 'down' &&
                isTRPCClientError(operation.result) &&
                (isAbortError(operation.result.cause) ||
                    operation.result.data?.code === 'CLIENT_CLOSED_REQUEST');
            return (
                !isExpectedAbort &&
                (process.env.NODE_ENV === 'development' ||
                    (operation.direction === 'down' &&
                        operation.result instanceof Error))
            );
        },
    });
    return createTRPCClient({
        links: [
            unspokenErrorLink,
            unreachableLink(unreachableText),
            refusedLoginLink,
            logger,
            transport,
        ],
        router: routerType<AppRouter>(),
    });
}

function getBaseUrl() {
    return typeof window === 'undefined'
        ? getPublicSiteOrigin()
        : window.location.origin;
}
