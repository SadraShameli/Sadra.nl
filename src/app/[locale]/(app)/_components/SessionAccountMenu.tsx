import { getServerSession } from '~/lib/auth/server';
import { shownSessionOf } from '~/lib/auth/shownSession';

import { SyncedAccountMenu } from './SyncedAccountMenu';

export function SessionAccountMenu() {
    return <SyncedAccountMenu session={readShownSession()} />;
}

async function readShownSession() {
    return shownSessionOf(await getServerSession());
}
