import { nextCookies } from 'better-auth/next-js';

interface HookedRequest {
    readonly path?: string | undefined;
    readonly query?: unknown;
}

const SESSION_PATH = '/get-session';

export function authCookies() {
    const plugin = nextCookies();
    return {
        ...plugin,
        hooks: {
            ...plugin.hooks,
            after: plugin.hooks.after.map(({ handler }) => ({
                handler,
                matcher: (request: HookedRequest) => !isOnlyReading(request),
            })),
        },
    };
}

function isOnlyReading({ path, query }: HookedRequest): boolean {
    return (
        path === SESSION_PATH &&
        typeof query === 'object' &&
        query !== null &&
        'disableRefresh' in query &&
        query.disableRefresh === true
    );
}
