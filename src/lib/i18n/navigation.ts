import type { Route } from 'next';

import { redirect as nextRedirect } from 'next/navigation';

import type { AppRoute } from './AppRoute';
import type { Locale } from './Locale';

import { localizedPath } from './localePath';

export { Link, type LinkProperties } from './Link';
export { usePathname, useRouter } from './useNavigation';

export function redirect({
    href,
    locale,
}: {
    readonly href: AppRoute;
    readonly locale: Locale;
}): never {
    return nextRedirect(localizedPath(href, locale) as Route);
}
