'use client';

import { useEffect } from 'react';

import { type ShownSession, useSessionCheck } from '~/lib/auth/useSessionCheck';
import { forgetLastFigures } from '~/lib/browserStorage';

import { AccountMenu } from './AccountMenu';

export function SyncedAccountMenu({ refreshAt, userId }: ShownSession) {
    useEffect(() => {
        if (userId === null) forgetLastFigures();
    }, [userId]);
    useSessionCheck({ refreshAt, userId });
    return <AccountMenu signedIn={Boolean(userId)} />;
}
