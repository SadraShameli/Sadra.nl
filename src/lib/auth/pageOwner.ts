import { LiveValue } from '~/lib/site/scroll/LiveValue';

export const PAGE_OWNER_HEADER = 'x-page-owner';

export type PageOwner = string | undefined;

export const contentOwner = new LiveValue<PageOwner>(undefined);

let shownOwner: PageOwner;

export function namePageOwner(headers: Headers): Headers {
    if (shownOwner !== undefined) headers.set(PAGE_OWNER_HEADER, shownOwner);
    return headers;
}

export function pageOwner(): PageOwner {
    return shownOwner;
}

export function sessionForPage<
    TSession extends { readonly user: { readonly id: string } },
>(session: null | TSession, owner: null | PageOwner): null | TSession {
    const isUnnamed = owner === null || owner === undefined;
    return isUnnamed || session?.user.id === owner ? session : null;
}

export function setPageOwner(userId: null | string): void {
    shownOwner = userId ?? undefined;
}
