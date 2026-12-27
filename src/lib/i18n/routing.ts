import { defineRouting } from 'next-intl/routing';

import { DEFAULT_LOCALE, LOCALES } from './Locale';
import { LOCALIZED_PATHNAMES } from './localizedPathnames';

export const routing = defineRouting({
    alternateLinks: false,
    defaultLocale: DEFAULT_LOCALE,
    localeCookie: { maxAge: 60 * 60 * 24 * 365 },
    localePrefix: 'as-needed',
    locales: LOCALES,
    pathnames: LOCALIZED_PATHNAMES,
});
