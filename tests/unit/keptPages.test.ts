import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { authCookiePrefix } from '~/lib/auth/cookiePrefix';
import proxy from '~/proxy';

const SITE = 'https://sadra.nl';
const ASKED_EACH_TIME = 'public, max-age=0, must-revalidate';
const RETURNING = {
    cookie: 'NEXT_LOCALE=en',
    'sec-fetch-dest': 'document',
    'sec-fetch-site': 'none',
};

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

beforeEach(() => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 28, 12) });
});

afterEach(() => {
    vi.useRealTimers();
});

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

it('takes the pages of the site before away from a visitor who comes back', () => {
    expect(answerTo('/login', RETURNING).get('Clear-Site-Data')).toBe(
        '"cache"',
    );
});

it.each([
    ['a new visitor', { cookie: '' }],
    ['a step inside the site', { 'sec-fetch-site': 'same-origin' }],
    ['a part of a page', { 'sec-fetch-dest': 'empty' }],
])('takes nothing away for %s', (_, headers) => {
    const asked = answerTo('/login', { ...RETURNING, ...headers });

    expect(asked.has('Clear-Site-Data')).toBe(false);
});

it('stops taking pages away once no browser can hold one', () => {
    vi.setSystemTime(Date.UTC(2027, 0, 4));

    expect(answerTo('/login', RETURNING).has('Clear-Site-Data')).toBe(false);
});
