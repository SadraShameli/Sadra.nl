'use client';

import { useLayoutEffect } from 'react';

import { authClient } from '~/lib/auth/client';

export type HydratedSession = NonNullable<
    Parameters<typeof authClient.hydrateSession>[0]
>;

export function SessionHydrator({
    session,
}: {
    readonly session: HydratedSession;
}) {
    useLayoutEffect(() => {
        authClient.hydrateSession(session);
    }, [session]);
    return null;
}
