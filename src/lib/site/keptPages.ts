import type { NextRequest } from 'next/server';

const ASKED_EACH_TIME = 'public, max-age=0, must-revalidate';
const LANGUAGE_COOKIE = 'NEXT_LOCALE';
const LAST_OLD_PAGE = Date.UTC(2027, 0, 4);

export function keptPagesOf(
    request: NextRequest,
    isPrivate: boolean,
): Readonly<Record<string, string>> {
    return {
        ...(!isPrivate && { 'Cache-Control': ASKED_EACH_TIME }),
        ...(mayHoldOldPages(request) && { 'Clear-Site-Data': '"cache"' }),
    };
}

function mayHoldOldPages({ cookies, headers }: NextRequest): boolean {
    return (
        Date.now() < LAST_OLD_PAGE &&
        cookies.has(LANGUAGE_COOKIE) &&
        headers.get('sec-fetch-dest') === 'document' &&
        headers.get('sec-fetch-site') !== 'same-origin'
    );
}
