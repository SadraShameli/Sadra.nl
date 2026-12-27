import { getLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import 'server-only';

import type { Session } from '~/lib/auth/server';
import type { AppRoute } from '~/lib/i18n/AppRoute';

import { isAdminOrAbove, isRoot } from '~/lib/auth/roles';
import { readSession } from '~/lib/auth/session';
import { redirect } from '~/lib/i18n/navigation';

export async function requireAdminUser(
    loginRoute: AppRoute,
): Promise<Session['user']> {
    const user = await requireSessionUser(loginRoute);
    if (!isAdminOrAbove(user.role)) notFound();
    return user;
}

export async function requireRootUser(
    loginRoute: AppRoute,
): Promise<Session['user']> {
    const user = await requireSessionUser(loginRoute);
    if (!isRoot(user.role)) notFound();
    return user;
}

export async function requireSessionUser(
    loginRoute: AppRoute,
): Promise<Session['user']> {
    const session = await readSession();
    if (!session?.user.id) {
        redirect({ href: loginRoute, locale: await getLocale() });
    }
    await connection();
    return session.user;
}
