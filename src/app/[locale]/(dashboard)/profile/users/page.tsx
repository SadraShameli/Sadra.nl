import type { Metadata } from 'next';

import { headers } from 'next/headers';
import { Suspense } from 'react';

import {
    pageMetadata,
    readPageName,
} from '~/app/[locale]/(dashboard)/_components/readPageName';
import { AccountManagement } from '~/app/[locale]/(dashboard)/profile/_components/AccountManagement';
import { ActionPlaceholder } from '~/app/[locale]/(dashboard)/profile/_components/ActionPlaceholder';
import {
    type UserRow,
    USERS_PAGE_SIZE,
    USERS_QUERY_KEY,
} from '~/app/[locale]/(dashboard)/profile/_components/userList';
import { DashboardPage } from '~/components/dashboard';
import { PendingPage } from '~/components/PendingPage';
import { requireAdminUser } from '~/lib/auth/guards';
import { resolveRole, ROLE } from '~/lib/auth/roles';
import { auth } from '~/lib/auth/server';
import { serverText } from '~/lib/i18n/serverText';
import { loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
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

async function loadUsers(): Promise<UserRow[]> {
    const requestHeaders = await headers();
    const users: UserRow[] = [];
    for (;;) {
        const page = await auth.api.listUsers({
            headers: requestHeaders,
            query: {
                limit: USERS_PAGE_SIZE,
                offset: users.length,
                sortBy: 'email',
                sortDirection: 'asc',
            },
        });
        users.push(
            ...page.users.map(
                ({ createdAt, email, id, image, name, role }) => ({
                    createdAt,
                    email,
                    id,
                    image,
                    name,
                    role,
                }),
            ),
        );
        if (page.users.length < USERS_PAGE_SIZE) return users;
    }
}

async function UsersContent() {
    const user = await requireAdminUser(loginRedirectFor(routes.profile.users));
    await prefetch({ queryFn: loadUsers, queryKey: USERS_QUERY_KEY });
    return (
        <HydrateClient>
            <AccountManagement
                callerRole={resolveRole(user.email, user.role)}
            />
        </HydrateClient>
    );
}
