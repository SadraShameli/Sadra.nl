'use client';

import { useLayoutEffect } from 'react';

import { contentOwner } from './pageOwner';

export function ContentOwnerMark({ userId }: { readonly userId: string }) {
    useLayoutEffect(() => {
        contentOwner.set(userId);
        return () => contentOwner.set(undefined);
    }, [userId]);
    return null;
}
