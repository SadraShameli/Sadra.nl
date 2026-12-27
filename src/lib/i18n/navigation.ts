import type { ComponentProps, ReactNode } from 'react';

import { createNavigation } from 'next-intl/navigation';

import type { AppHref, AppRoute, SearchOrHash } from './AppRoute';
import type { Locale } from './Locale';

import { routing } from './routing';

const navigation = createNavigation(routing);

export type LinkProperties = Omit<
    ComponentProps<typeof navigation.Link>,
    'href'
> & { readonly href: AppHref };

type AppRouter = Omit<LocalizedRouter, 'prefetch' | 'push' | 'replace'> & {
    readonly prefetch: Navigate<LocalizedRouter['prefetch']>;
    readonly push: Navigate<LocalizedRouter['push']>;
    readonly replace: Navigate<LocalizedRouter['replace']>;
};

type LocalizedRouter = ReturnType<typeof navigation.useRouter>;

type Navigate<Handler extends (...input: never[]) => void> = (
    href: AppRoute | SearchOrHash,
    options?: Parameters<Handler>[1],
) => void;

export const Link = navigation.Link as (
    properties: LinkProperties,
) => ReactNode;

export const getPathname: (target: {
    readonly href: AppRoute;
    readonly locale: Locale;
}) => string = navigation.getPathname;

export const redirect: (target: {
    readonly href: AppRoute;
    readonly locale: Locale;
}) => never = navigation.redirect;

export const useRouter: () => AppRouter = navigation.useRouter;

export const { usePathname } = navigation;
