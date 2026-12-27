'use client';

import type { z } from 'zod';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useReadOnShow } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/useReadOnShow';

import {
    type LastFigures,
    readLastFigures,
    writeLastFigures,
} from './lastFigures';

const MS_PER_SECOND = 1000;

interface NewFigures<T> {
    readonly entry: LastFigures<T>;
    readonly key: string;
    readonly stored: LastFigures<T> | null;
}

export function useLastFigures<T>({
    current,
    key,
    schema,
}: {
    readonly current: null | T;
    readonly key: null | string;
    readonly schema: z.ZodType<T>;
}): LastFigures<T> | null {
    const readStored = useCallback(
        () => (key === null ? null : readLastFigures(schema, key)),
        [key, schema],
    );
    const stored = useReadOnShow(readStored);
    const [latest, setLatest] = useState<NewFigures<T> | null>(null);
    const startedAt = useRef<null | { at: number; key: string }>(null);

    useEffect(() => {
        if (key === null) return;
        const now = Date.now();
        if (current === null) {
            if (startedAt.current?.key !== key) {
                startedAt.current = { at: now, key };
            }
            return;
        }
        const started = startedAt.current;
        startedAt.current = null;
        if (started?.key !== key) return;
        const entry = {
            figures: current,
            savedAt: new Date(now).toISOString(),
            seconds: (now - started.at) / MS_PER_SECOND,
        };
        writeLastFigures(key, entry);
        setLatest({ entry, key, stored });
    }, [current, key, stored]);

    return latest !== null && latest.key === key && latest.stored === stored
        ? latest.entry
        : stored;
}
