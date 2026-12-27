import { getServerSession } from '~/lib/auth/server';
import { shownSessionOf } from '~/lib/auth/shownSession';

import { SyncedAccountMenu } from './SyncedAccountMenu';

export async function SessionAccountMenu() {
    return <SyncedAccountMenu {...shownSessionOf(await getServerSession())} />;
}
