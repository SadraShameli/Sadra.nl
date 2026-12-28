'use client';

import type { Route } from 'next';
import { useLocale } from 'next-intl';
import {
    usePathname as useNextPathname,
    useRouter as useNextRouter,
} from 'next/navigation';
import { useMemo } from 'react';

import { fadeFor } from '~/components/pageLeave';

import type { AppRoute, SearchOrHash } from './AppRoute';
import { localizedPath, splitLocale } from './localePath';

type AppRouter = Omit<NextRouter, 'prefetch' | 'push' | 'replace'> & {
    readonly prefetch: Navigate<NextRouter['prefetch']>;
    readonly push: Navigate<NextRouter['push']>;
    readonly replace: Navigate<NextRouter['replace']>;
};

type Navigate<Handler extends (...input: never[]) => void> = (
    href: AppRoute | SearchOrHash,
    options?: Parameters<Handler>[1],
) => void;

type NextRouter = ReturnType<typeof useNextRouter>;

export function usePathname(): string {
    return splitLocale(useNextPathname()).pathname;
}

export function useRouter(): AppRouter {
    const router = useNextRouter();
    const locale = useLocale();
    return useMemo(() => {
        const localized = (href: string) =>
            localizedPath(href, locale) as Route;
        return {
            ...router,
            prefetch: (href, options) =>
                router.prefetch(localized(href), options),
            push: (href, options) => {
                fadeFor(href);
                router.push(localized(href), options);
            },
            replace: (href, options) => {
                if (options?.scroll !== false) fadeFor(href);
                router.replace(localized(href), options);
            },
        };
    }, [locale, router]);
}
