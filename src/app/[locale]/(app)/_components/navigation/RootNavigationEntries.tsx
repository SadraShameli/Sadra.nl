import { isRoot } from '~/lib/auth/roles';
import { readSession } from '~/lib/auth/session';

import { ACCOUNTING_NAV_ENTRY } from './siteNavigation';
import { StreamedNavEntry } from './StreamedNavEntry';

export async function RootAccountingEntry() {
    const session = await readSession();
    return isRoot(session?.user.role) ? (
        <StreamedNavEntry entry={ACCOUNTING_NAV_ENTRY} />
    ) : null;
}
