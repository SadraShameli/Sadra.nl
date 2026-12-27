'use client';

import { Suspense, use, useEffect, useState } from 'react';

import { QuietErrorBoundary } from '~/components/QuietErrorBoundary';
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
            <QuietErrorBoundary>
                <Suspense fallback={null}>
                    <SessionReader onRead={setIsSignedIn} session={session} />
                </Suspense>
            </QuietErrorBoundary>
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
