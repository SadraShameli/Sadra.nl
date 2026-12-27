import type { AppHref } from '~/lib/i18n/AppRoute';

import { splitLocale } from '~/lib/i18n/localePath';
import { LiveValue } from '~/lib/site/scroll/LiveValue';

export const pageLeave = new LiveValue(false);

export function fadeFor(href: AppHref): void {
    pageLeave.set(isOtherPage(targetOf(href)));
}

export function targetOf(href: AppHref): URL {
    const { hash, origin, search } = window.location;
    const here = new URL(
        `${splitLocale(window.location.pathname).pathname}${search}${hash}`,
        origin,
    );
    if (typeof href === 'string') return new URL(href, here);
    const target = new URL(href.pathname ?? here.pathname, here);
    target.search =
        href.search ??
        (typeof href.pathname === 'string' ? '' : here.search);
    target.hash = href.hash ?? '';
    return target;
}

function isOtherPage({ pathname, search }: URL): boolean {
    return (
        pathname !== splitLocale(window.location.pathname).pathname ||
        search !== window.location.search
    );
}
