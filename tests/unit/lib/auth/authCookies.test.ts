import { AsyncLocalStorage } from 'node:async_hooks';

import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { authCookies } from '~/lib/auth/authCookies';

const tables: Record<string, object[]> = {
    account: [],
    session: [],
    user: [],
    verification: [],
};
const auth = betterAuth({
    baseURL: 'http://localhost',
    database: memoryAdapter(tables),
    emailAndPassword: { enabled: true },
    plugins: [authCookies()],
    secret: 'auth-cookies-test-secret-0123456789',
});

async function insideAction(cookie: string, run: () => Promise<unknown>) {
    const [
        { workAsyncStorage },
        { workUnitAsyncStorage },
        { MutableRequestCookiesAdapter },
        { RequestCookies },
    ] = await Promise.all([
        import('next/dist/server/app-render/work-async-storage.external.js'),
        import('next/dist/server/app-render/work-unit-async-storage.external.js'),
        import('next/dist/server/web/spec-extension/adapters/request-cookies.js'),
        import('next/dist/server/web/spec-extension/cookies.js'),
    ]);
    const headers = new Headers({ cookie, 'next-action': 'save' });
    const cookies = MutableRequestCookiesAdapter.wrap(
        new RequestCookies(headers),
    );
    const page: { pathWasRevalidated?: unknown; route: string } = {
        route: '/profile',
    };
    const request = {
        cookies,
        headers,
        mutableCookies: cookies,
        phase: 'action',
        type: 'request',
        userspaceMutableCookies: cookies,
    };
    const answer = await workAsyncStorage.run(page as never, () =>
        workUnitAsyncStorage.run(request as never, run),
    );
    return { answer, isPageDrawnAgain: page.pathWasRevalidated !== undefined };
}

describe('a session read inside an action, for a login that is gone', () => {
    let cookie = '';

    beforeAll(async () => {
        vi.stubGlobal('AsyncLocalStorage', AsyncLocalStorage);
        const { headers } = await auth.api.signUpEmail({
            body: {
                email: 'ada@example.test',
                name: 'Ada',
                password: 'Quartz-Lantern-Harbor-97',
            },
            returnHeaders: true,
        });
        cookie = headers
            .getSetCookie()
            .map((line) => line.split(';', 1)[0])
            .join('; ');
    });

    afterAll(() => {
        vi.unstubAllGlobals();
    });

    const read = (disableRefresh: boolean) =>
        insideAction(cookie, () =>
            auth.api.getSession({
                headers: new Headers({ cookie }),
                query: { disableRefresh },
            }),
        );

    it('knows the person while the login is there', async () => {
        const { answer } = await read(true);
        expect(answer).toMatchObject({ user: { email: 'ada@example.test' } });
    });

    it('writes no cookie, so Next.js leaves the page as it is', async () => {
        tables.session = [];
        expect(await read(true)).toEqual({
            answer: null,
            isPageDrawnAgain: false,
        });
    });

    it('still writes them where the read may renew the login', async () => {
        tables.session = [];
        expect(await read(false)).toEqual({
            answer: null,
            isPageDrawnAgain: true,
        });
    });
});
