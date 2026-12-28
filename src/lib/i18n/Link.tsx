'use client';

import { useLocale } from 'next-intl';
import NextLink from 'next/link';
import type { ComponentProps } from 'react';

import { fadeFor, pageLeave } from '~/components/pageLeave';

import type { AppHref } from './AppRoute';
import type { Locale } from './Locale';
import { localizedPath } from './localePath';

type NextHref = ComponentProps<typeof NextLink>['href'];

export type LinkProperties = Omit<ComponentProps<typeof NextLink>, 'href'> & {
    readonly href: AppHref;
};

export function Link({ href, onNavigate, ...properties }: LinkProperties) {
    return (
        <NextLink
            {...properties}
            href={localizedHref(href, useLocale())}
            onNavigate={(event) => {
                fadeFor(href);
                onNavigate?.({
                    preventDefault: () => {
                        event.preventDefault();
                        pageLeave.set(false);
                    },
                });
            }}
        />
    );
}

function localizedHref(href: AppHref, locale: Locale): NextHref {
    if (typeof href === 'string')
        return localizedPath(href, locale) as NextHref;
    return typeof href.pathname === 'string'
        ? { ...href, pathname: localizedPath(href.pathname, locale) }
        : href;
}
