'use client';

import type { ComponentProps } from 'react';

import { useLocale } from 'next-intl';
import NextLink from 'next/link';

import type { AppHref } from './AppRoute';
import type { Locale } from './Locale';

import { localizedPath } from './localePath';

type NextHref = ComponentProps<typeof NextLink>['href'];

export type LinkProperties = Omit<ComponentProps<typeof NextLink>, 'href'> & {
    readonly href: AppHref;
};

export function Link({ href, ...properties }: LinkProperties) {
    return <NextLink {...properties} href={localizedHref(href, useLocale())} />;
}

function localizedHref(href: AppHref, locale: Locale): NextHref {
    if (typeof href === 'string') return localizedPath(href, locale) as NextHref;
    return typeof href.pathname === 'string'
        ? { ...href, pathname: localizedPath(href.pathname, locale) }
        : href;
}
