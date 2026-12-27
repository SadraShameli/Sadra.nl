'use client';

import { useTranslations } from 'next-intl';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { pageLeave } from './pageLeave';

const SAID_AFTER_MS = 700;
const LONGEST_WAIT_MS = 15_000;

export function LeavingPage() {
    const t = useTranslations('common.status');
    const place = `${usePathname()}?${useSearchParams().toString()}`;
    const isLeaving = useSyncExternalStore(subscribe, isOnTheWay, stays);
    const [isLong, setIsLong] = useState(false);

    useEffect(() => pageLeave.set(false), [place]);

    useEffect(() => {
        const lifetime = new AbortController();
        const { signal } = lifetime;
        const arrive = () => queueMicrotask(() => pageLeave.set(false));
        window.addEventListener('popstate', arrive, { signal });
        window.addEventListener(
            'pageshow',
            ({ persisted }) => {
                if (persisted) arrive();
            },
            { signal },
        );
        if ('navigation' in window) {
            window.navigation.addEventListener('currententrychange', arrive, {
                signal,
            });
        }
        return () => lifetime.abort();
    }, []);

    useEffect(() => {
        if (!isLeaving) return undefined;
        const { dataset } = document.documentElement;
        dataset.leaving = '';
        const said = setTimeout(() => setIsLong(true), SAID_AFTER_MS);
        const stopped = setTimeout(() => pageLeave.set(false), LONGEST_WAIT_MS);
        return () => {
            delete dataset.leaving;
            clearTimeout(said);
            clearTimeout(stopped);
            setIsLong(false);
        };
    }, [isLeaving]);

    return (
        <span className="sr-only" role="status">
            {isLong ? t('loading') : ''}
        </span>
    );
}

function isOnTheWay(): boolean {
    return pageLeave.get();
}

function stays(): false {
    return false;
}

function subscribe(onChange: () => void): () => void {
    return pageLeave.subscribe(onChange);
}
