import { formatUrl } from 'next/dist/shared/lib/router/utils/format-url';

import type { AppHref } from '~/lib/i18n/AppRoute';
import { currentPathname } from '~/lib/i18n/currentPathname';
import { LiveValue } from '~/lib/site/scroll/LiveValue';

export const pageLeave = new LiveValue(false);

const shownPathname = new LiveValue<null | string>(null);

export function arriveAt(pathname: string): void {
    shownPathname.set(pathname);
    pageLeave.set(false);
}

export function fadeFor(href: AppHref): void {
    pageLeave.set(isOtherPage(targetOf(href)));
}

export function isPageOnTheWay(): boolean {
    const shown = shownPathname.get();
    return pageLeave.get() || (shown !== null && shown !== currentPathname());
}

export function onPageSettled(listener: () => void): () => void {
    const stops = [
        pageLeave.subscribe(listener),
        shownPathname.subscribe(listener),
    ];
    return () => {
        for (const stop of stops) stop();
    };
}

export function targetOf(href: AppHref): URL {
    const { hash, origin, search } = window.location;
    const here = new URL(`${currentPathname()}${search}${hash}`, origin);
    return new URL(typeof href === 'string' ? href : formatUrl(href), here);
}

function isOtherPage({ pathname, search }: URL): boolean {
    return pathname !== currentPathname() || search !== window.location.search;
}
