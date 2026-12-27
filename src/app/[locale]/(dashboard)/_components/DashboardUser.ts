import type { Role } from '~/lib/auth/roles';
import type { ShownSession } from '~/lib/auth/useSessionCheck';

export interface DashboardUser {
    readonly email: string;
    readonly name: string;
    readonly role: Role;
    readonly shownSession: ShownSession;
}
