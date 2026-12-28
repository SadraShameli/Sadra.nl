import { asc } from 'drizzle-orm';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import {
    pageMetadata,
    readPageName,
} from '~/app/[locale]/(dashboard)/_components/readPageName';
import { AccountManagement } from '~/app/[locale]/(dashboard)/profile/_components/AccountManagement';
import { ActionPlaceholder } from '~/app/[locale]/(dashboard)/profile/_components/ActionPlaceholder';
import {
    type UserRow,
    USERS_QUERY_KEY,
} from '~/app/[locale]/(dashboard)/profile/_components/userList';
import { DashboardPage } from '~/components/dashboard';
import { PendingPage } from '~/components/PendingPage';
import { requireAdminUser } from '~/lib/auth/guards';
import { resolveRole, ROLE } from '~/lib/auth/roles';
import { serverText } from '~/lib/i18n/serverText';
import { loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { db, user } from '~/server/db';
import { HydrateClient, prefetch } from '~/trpc/server';

export function generateMetadata(): Promise<Metadata> {
    return pageMetadata(routes.profile.users);
}

export default async function UsersPage() {
    const { t } = await serverText('profile.pages.users');
    const users = await serverText('profile.users');
    return (
        <DashboardPage
            actions={
                <ActionPlaceholder isShown={false} label={users.t('new')} />
            }
            description={t('description')}
            title={await readPageName(routes.profile.users)}
        >
            <Suspense
                fallback={
                    <PendingPage>
                        <AccountManagement callerRole={ROLE.USER} />
                    </PendingPage>
                }
            >
                <UsersContent />
            </Suspense>
        </DashboardPage>
    );
}

function loadUsers(): Promise<UserRow[]> {
    return db
        .select({
            createdAt: user.createdAt,
            email: user.email,
            id: user.id,
            image: user.image,
            name: user.name,
            role: user.role,
        })
        .from(user)
        .orderBy(asc(user.email));
}

async function UsersContent() {
    const admin = await requireAdminUser(
        loginRedirectFor(routes.profile.users),
    );
    await prefetch({ queryFn: loadUsers, queryKey: USERS_QUERY_KEY });
    return (
        <HydrateClient>
            <AccountManagement
                callerRole={resolveRole(admin.email, admin.role)}
            />
        </HydrateClient>
    );
}
