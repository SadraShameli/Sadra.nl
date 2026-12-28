import { NextRequest } from 'next/server';
import { expect, it } from 'vitest';

import { authCookiePrefix } from '~/lib/auth/cookiePrefix';
import proxy from '~/proxy';

const SITE = 'https://sadra.nl';
const ASKED_EACH_TIME = 'public, max-age=0, must-revalidate';

function answerTo(
    pathname: string,
    headers: Record<string, string> = {},
): Headers {
    return visit(pathname, headers).headers;
}

function visit(
    pathname: string,
    headers: Record<string, string> = {},
): Response {
    return proxy(new NextRequest(`${SITE}${pathname}`, { headers }));
}

it.each(['/', '/login', '/nl/inloggen', '/legal/privacy'])(
    'lets no browser show %s from before an update',
    (pathname) => {
        expect(answerTo(pathname).get('Cache-Control')).toBe(ASKED_EACH_TIME);
    },
);

it('leaves a private page to what the page itself says', () => {
    const cookie = `__Secure-${authCookiePrefix}.session_token=invented`;
    const { headers, status } = visit('/profile/lifting', { cookie });

    expect(status).toBe(200);
    expect(headers.has('Cache-Control')).toBe(false);
});

it('never asks a browser to empty what it keeps, which can hold up a visit', () => {
    const { headers } = visit('/login', {
        cookie: 'NEXT_LOCALE=en',
        'sec-fetch-dest': 'document',
        'sec-fetch-site': 'none',
    });

    expect(headers.has('Clear-Site-Data')).toBe(false);
});
