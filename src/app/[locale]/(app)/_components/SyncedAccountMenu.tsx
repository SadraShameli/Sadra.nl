'use client';

import { Suspense, use, useEffect, useState } from 'react';

import { type ShownSession, useSessionCheck } from '~/lib/auth/useSessionCheck';
import { forgetLastFigures } from '~/lib/browserStorage';

import { AccountMenu } from './AccountMenu';

interface SessionReaderProperties {
    readonly onRead: (isSignedIn: boolean) => void;
    readonly session: Promise<ShownSession>;
}

export function SyncedAccountMenu({
    session,
}: Pick<SessionReaderProperties, 'session'>) {
    const [isSignedIn, setIsSignedIn] = useState(false);
    return (
        <>
            <AccountMenu signedIn={isSignedIn} />
            <Suspense fallback={null}>
                <SessionReader onRead={setIsSignedIn} session={session} />
            </Suspense>
        </>
    );
}

function SessionReader({ onRead, session }: SessionReaderProperties) {
    const { refreshAt, userId } = use(session);
    const isSignedIn = userId !== null;
    useEffect(() => {
        onRead(isSignedIn);
        if (!isSignedIn) forgetLastFigures();
    }, [isSignedIn, onRead]);
    useSessionCheck({ refreshAt, userId });
    return null;
}
