'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';

import { LoadingStatus } from '~/components/LoadingStatus';
import { usePathname } from '~/lib/i18n/navigation';

import { arriveAt, pageLeave } from './pageLeave';

const LONGEST_WAIT_MS = 15_000;

export function LeavingPage() {
    const t = useTranslations('common.status');
    const pathname = usePathname();
    const query = useSearchParams().toString();
    const isLeaving = useSyncExternalStore(subscribe, isOnTheWay, stays);

    useEffect(() => arriveAt(pathname), [pathname, query]);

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
        const stopped = setTimeout(() => pageLeave.set(false), LONGEST_WAIT_MS);
        return () => {
            delete dataset.leaving;
            clearTimeout(stopped);
        };
    }, [isLeaving]);

    return <LoadingStatus isWaiting={isLeaving}>{t('loading')}</LoadingStatus>;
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
