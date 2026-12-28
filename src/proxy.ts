import { getSessionCookie } from 'better-auth/cookies';
import createIntlMiddleware from 'next-intl/middleware';
import { type NextRequest, NextResponse } from 'next/server';

import { authCookiePrefix } from '~/lib/auth/cookiePrefix';
import { addressTemplates } from '~/lib/i18n/addressWords';
import { DEFAULT_LOCALE } from '~/lib/i18n/Locale';
import {
    explicitLocalePath,
    hasOwnWords,
    splitLocale,
} from '~/lib/i18n/localePath';
import { routing } from '~/lib/i18n/routing';
import { keptPagesOf } from '~/lib/site/keptPages';
import { MISSING_SEGMENT } from '~/lib/site/missingPage';
import { isPrivatePath, loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';

const TEMPORARY_REDIRECT_STATUS = 307;

const localize = createIntlMiddleware({
    ...routing,
    pathnames: addressTemplates(),
});

export interface ProxyRedirect {
    location: string;
    status: number;
}

export default function proxy(request: NextRequest) {
    const { pathname, search } = request.nextUrl;
    if (!isReadable(pathname)) return showMissingPage(request);
    if (isResumePdf(pathname)) return NextResponse.next();
    if (!hasOwnWords(pathname)) return showMissingPage(request);
    const redirect = proxyRedirect(
        pathname,
        search,
        getSessionCookie(request, { cookiePrefix: authCookiePrefix }) !== null,
    );
    const response =
        redirect === null
            ? localize(request)
            : NextResponse.redirect(
                  new URL(redirect.location, request.url),
                  redirect.status,
              );
    const isPrivate = isPrivatePath(splitLocale(pathname).pathname);
    for (const [name, value] of Object.entries(
        keptPagesOf(request, isPrivate),
    )) {
        response.headers.set(name, value);
    }
    return response;
}

export function proxyRedirect(
    requestedPathname: string,
    search: string,
    hasSession: boolean,
): null | ProxyRedirect {
    const { locale, pathname } = splitLocale(requestedPathname);
    return hasSession ||
        isResumePdf(requestedPathname) ||
        !isPrivatePath(pathname)
        ? null
        : temporaryRedirect(
              locale === null
                  ? loginRedirectFor(pathname, search)
                  : explicitLocalePath(
                        loginRedirectFor(pathname, search),
                        locale,
                    ),
          );
}

export const config = {
    matcher: [
        '/((?!api/|_next/|monitoring$|apple-icon|icon|opengraph-image|.*[.].*).*)',
        '/((?!api/|_next/).*%.*)',
        '/:locale(en|nl)?/(profile|profiel)/:path*',
    ],
};

function isReadable(pathname: string): boolean {
    try {
        decodeURIComponent(pathname);
        return true;
    } catch {
        return false;
    }
}

function isResumePdf(pathname: string): boolean {
    const name = pathname.split('/').at(-2);
    return name !== undefined && pathname === routes.resume.pdf(name);
}

function showMissingPage({ nextUrl, url }: NextRequest): NextResponse {
    const locale = splitLocale(nextUrl.pathname).locale ?? DEFAULT_LOCALE;
    return NextResponse.rewrite(new URL(`/${locale}/${MISSING_SEGMENT}`, url));
}

function temporaryRedirect(location: string): ProxyRedirect {
    return { location, status: TEMPORARY_REDIRECT_STATUS };
}
