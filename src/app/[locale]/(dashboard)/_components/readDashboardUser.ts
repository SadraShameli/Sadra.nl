import 'server-only';

import { resolveRole } from '~/lib/auth/roles';
import { getServerSession } from '~/lib/auth/server';
import { shownSessionOf } from '~/lib/auth/shownSession';

import type { DashboardUser } from './DashboardUser';

export async function readDashboardUser(): Promise<DashboardUser | null> {
    const session = await getServerSession();
    if (session === null) return null;
    const { email, name, role } = session.user;
    return {
        email,
        name,
        role: resolveRole(email, role),
        shownSession: shownSessionOf(session),
    };
}
