import 'server-only';
import { Suspense } from 'react';

import { getServerSession } from '~/lib/auth/server';
import { HydrateClient } from '~/trpc/server';

import { SessionHydrator } from './SessionHydrator';

interface SignedInDataProperties {
    readonly load: () => Promise<unknown>;
}

export function SignedInData(properties: SignedInDataProperties) {
    return (
        <Suspense fallback={null}>
            <LoadedSignedInData {...properties} />
        </Suspense>
    );
}

async function LoadedSignedInData({ load }: SignedInDataProperties) {
    const current = await getServerSession();
    if (current === null) return null;
    await load();
    const { session, user } = current;
    return (
        <HydrateClient>
            <SessionHydrator
                session={{ session: { ...session, token: '' }, user }}
            />
        </HydrateClient>
    );
}
