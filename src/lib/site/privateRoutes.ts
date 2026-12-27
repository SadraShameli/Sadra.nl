import type { AppRoute } from '~/lib/i18n/AppRoute';

import {
    isSameOriginRoute,
    type PathWithQuery,
    PRIVATE_PREFIXES,
    PUBLIC_PREFIXES,
    routes,
    withQuery,
} from '~/lib/site/routes';

export const CALLBACK_URL_MAX_LENGTH = 512;

export function currentCallbackUrl(): AppRoute {
    return readCallbackUrl(new URLSearchParams(window.location.search));
}

export function isCallbackUrl(value: unknown): value is AppRoute {
    return isSameOriginRoute(value) && value.length <= CALLBACK_URL_MAX_LENGTH;
}

export function isPrivatePath(pathname: string): boolean {
    return (
        longestPrefixOf(pathname, PRIVATE_PREFIXES) >
        longestPrefixOf(pathname, PUBLIC_PREFIXES)
    );
}

export function loginRedirectFor(
    pathname: string,
    search = '',
): PathWithQuery<typeof routes.auth.login> {
    const query = search.startsWith('?') ? search.slice(1) : search;
    const candidates =
        query === '' ? [pathname] : [`${pathname}?${query}`, pathname];
    const callbackUrl = candidates.find(isCallbackUrl);
    return withQuery(routes.auth.login, { callbackUrl });
}

export function loginRedirectForPage(
    pathname: string,
    searchParameters: Readonly<Record<string, string | string[] | undefined>>,
): PathWithQuery<typeof routes.auth.login> {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(searchParameters)) {
        for (const single of [value ?? []].flat()) query.append(name, single);
    }
    return loginRedirectFor(pathname, query.toString());
}

export function readCallbackUrl(
    searchParameters: Pick<URLSearchParams, 'get'>,
): AppRoute {
    const callbackUrl = searchParameters.get('callbackUrl');
    return isCallbackUrl(callbackUrl) ? callbackUrl : routes.home;
}

function longestPrefixOf(
    pathname: string,
    prefixes: readonly string[],
): number {
    return Math.max(
        0,
        ...prefixes
            .filter(
                (prefix) =>
                    pathname === prefix || pathname.startsWith(`${prefix}/`),
            )
            .map((prefix) => prefix.length),
    );
}
