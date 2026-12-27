import { inOwnWords, inSharedWords } from './addressWords';
import { DEFAULT_LOCALE, type Locale, LOCALES } from './Locale';

const DEFAULT_ALTERNATE = 'x-default';
const HOME_SLASH = /^\/(?=$|[?#])/u;

export interface LocalizedPath {
    readonly locale: Locale | null;
    readonly pathname: string;
}

export function explicitLocalePath(pathname: string, locale: Locale): string {
    if (!pathname.startsWith('/')) return pathname;
    return `/${locale}${inOwnWords(pathname, locale).replace(HOME_SLASH, '')}`;
}

export function hasOwnWords(pathname: string): boolean {
    const { locale, pathname: page } = splitLocale(pathname);
    const words = inOwnWords(page, locale ?? DEFAULT_LOCALE);
    return words === withoutLocale(pathname, locale);
}

export function languageAlternates(
    pathname: string,
): Readonly<Record<string, string>> {
    return {
        ...Object.fromEntries(
            LOCALES.map((locale) => [locale, localizedPath(pathname, locale)]),
        ),
        [DEFAULT_ALTERNATE]: pathname,
    };
}

export function localizedPath(pathname: string, locale: Locale): string {
    return locale === DEFAULT_LOCALE
        ? pathname
        : explicitLocalePath(pathname, locale);
}

export function splitLocale(pathname: string): LocalizedPath {
    const segment = pathname.split('/', 2)[1]?.toLowerCase();
    const locale = LOCALES.find((candidate) => candidate === segment) ?? null;
    return { locale, pathname: inSharedWords(withoutLocale(pathname, locale)) };
}

function withoutLocale(pathname: string, locale: Locale | null): string {
    if (locale === null) return pathname;
    const rest = pathname.slice(locale.length + 1);
    return rest === '' ? '/' : rest;
}
