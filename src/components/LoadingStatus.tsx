'use client';

import { useEffect, useState } from 'react';

const SAID_AFTER_MS = 700;

export function LoadingStatus({
    children,
    isWaiting = true,
}: {
    readonly children: string;
    readonly isWaiting?: boolean;
}) {
    const [isLong, setIsLong] = useState(false);
    useEffect(() => {
        if (!isWaiting) return undefined;
        const said = setTimeout(() => setIsLong(true), SAID_AFTER_MS);
        return () => {
            clearTimeout(said);
            setIsLong(false);
        };
    }, [isWaiting]);
    return (
        <span className="sr-only" role="status">
            {isLong ? children : ''}
        </span>
    );
}
