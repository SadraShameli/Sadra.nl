'use client';

import { useState } from 'react';

import { useIntent } from '~/components/useIntent';

export function useIntentPrefetch(target = '') {
    const [wanted, setWanted] = useState<string>();
    const intentOf = useIntent(setWanted);
    return { ...intentOf(target), prefetch: wanted === target || ('auto' as const) } as const;
}
