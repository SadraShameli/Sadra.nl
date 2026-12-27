'use client';

import { use } from 'react';

import {
    type ShownSession,
    useSessionCheck,
} from '~/lib/auth/useSessionCheck';

import type { DashboardUser } from './DashboardUser';

const NO_SESSION: ShownSession = { refreshAt: null, userId: null };

export function SessionWatch({
    user,
}: {
    readonly user: Promise<DashboardUser | null>;
}) {
    useSessionCheck(use(user)?.shownSession ?? NO_SESSION, {
        isPrivate: true,
    });
    return null;
}
