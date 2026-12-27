import { Locale } from './Locale';

export const LOCALIZED_PATHNAMES: Readonly<
    Record<string, Readonly<Record<Locale, string>>>
> = {
    '/legal/privacy': {
        [Locale.Dutch]: '/juridisch/privacybeleid',
        [Locale.English]: '/legal/privacy',
    },
    '/legal/terms': {
        [Locale.Dutch]: '/juridisch/gebruiksvoorwaarden',
        [Locale.English]: '/legal/terms',
    },
};
