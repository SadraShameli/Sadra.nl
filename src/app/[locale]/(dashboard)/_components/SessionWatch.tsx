'use client';

import { use } from 'react';

import { useHasUnsavedChanges } from '~/components/NavigationBlocker';
import {
    discardPage,
    type ShownSession,
    useSessionCheck,
} from '~/lib/auth/useSessionCheck';

import type { DashboardUser } from './DashboardUser';

import { SessionEndedDialog } from './SessionEndedDialog';

const NO_SESSION: ShownSession = { refreshAt: null, userId: null };

export function SessionWatch({
    user,
}: {
    readonly user: Promise<DashboardUser | null>;
}) {
    const isUnsaved = useHasUnsavedChanges();
    const hasLoginEnded = useSessionCheck(
        use(user)?.shownSession ?? NO_SESSION,
        { isPrivate: true, isUnsaved },
    );
    if (!hasLoginEnded) return null;
    return <SessionEndedDialog onDiscard={discardPage} />;
}
