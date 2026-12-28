import 'server-only';
import { Suspense } from 'react';

import { getServerSession } from '~/lib/auth/server';
import { HydrateClient } from '~/trpc/server';

import { SessionHydrator } from './SessionHydrator';

interface SignedInDataProperties {
    readonly load?: () => Promise<unknown>;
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
    if (current === null) return <SessionHydrator session={null} />;
    const hydrator = (
        <SessionHydrator session={{ user: { id: current.user.id } }} />
    );
    if (load === undefined) return hydrator;
    await load();
    return <HydrateClient>{hydrator}</HydrateClient>;
}
