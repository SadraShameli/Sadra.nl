import { afterEach, expect, it } from 'vitest';

import {
    namePageOwner,
    PAGE_OWNER_HEADER,
    sessionForPage,
    setPageOwner,
} from '~/lib/auth/pageOwner';

const SESSION = { user: { id: 'user-b' } };

afterEach(() => setPageOwner(null));

it('names the owner with a request, and nobody on a page without one', () => {
    expect(namePageOwner(new Headers()).has(PAGE_OWNER_HEADER)).toBe(false);
    setPageOwner('user-a');
    expect(namePageOwner(new Headers()).get(PAGE_OWNER_HEADER)).toBe('user-a');
});

it.each([
    ['the owner', 'user-b', SESSION],
    ['somebody else', 'user-a', null],
    ['a page that names nobody', null, SESSION],
    ['an action that names nobody', undefined, SESSION],
])('gives the session to %s', (_name, owner, expected) => {
    expect(sessionForPage(SESSION, owner)).toBe(expected);
});
