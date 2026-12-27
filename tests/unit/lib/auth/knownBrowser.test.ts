import { afterEach, describe, expect, it, vi } from 'vitest';

import { knownBrowserOf } from '~/lib/auth/knownBrowser';

import {
    BASE_URL,
    buildHarness,
    PASSWORD,
    sessionCookie,
} from './emailCodeHarness';

const EMAIL = 'member@example.test';
const SECRET = 'email-code-test-secret-0123456789';

vi.mock('server-only', () => ({}));

function cookiesOf(response: Response): string {
    return response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';', 1)[0] ?? '')
        .join('; ');
}

function browserOf(response: Response): null | string {
    return knownBrowserOf(cookiesOf(response), EMAIL, SECRET);
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('the mark of a known browser', () => {
    it('is set by a login link and by a code', async () => {
        const { get, lastSent, post, requestSignIn } = buildHarness();
        await requestSignIn(EMAIL);
        const byLink = browserOf(await get(lastSent().url));
        const otp = await requestSignIn(EMAIL);
        const byCode = browserOf(
            await post('/sign-in/email-otp', { email: EMAIL, otp }),
        );

        expect(byLink).not.toBeNull();
        expect(byCode).not.toBeNull();
        expect(byCode).not.toBe(byLink);
    });

    it('is set when Google or GitHub sends the person back', async () => {
        const { get, post } = buildHarness();
        const started = await post('/sign-in/social', { provider: 'github' });
        const { url } = (await started.json()) as { url: string };
        const state = new URL(url).searchParams.get('state') ?? '';
        vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
            const address =
                input instanceof Request ? input.url : String(input);
            if (address.endsWith('/access_token')) {
                return Promise.resolve(
                    Response.json({ access_token: 'a', token_type: 'bearer' }),
                );
            }
            return Promise.resolve(
                Response.json(
                    address.endsWith('/emails')
                        ? [{ email: EMAIL, primary: true, verified: true }]
                        : { email: EMAIL, id: 7, login: 'member', name: 'M' },
                ),
            );
        });
        const back = await get(
            `${BASE_URL}/api/auth/callback/github?code=abc&state=${state}`,
            cookiesOf(started),
        );

        expect(sessionCookie(back)).not.toBe('');
        expect(browserOf(back)).not.toBeNull();
    });

    it('stays the same when the person logs in again', async () => {
        const { get, post, signUp } = buildHarness();
        const { url } = await signUp(EMAIL);
        const first = await get(url);
        const again = await post(
            '/sign-in/email',
            { email: EMAIL, password: PASSWORD },
            cookiesOf(first),
        );

        expect(browserOf(first)).not.toBeNull();
        expect(browserOf(again)).toBe(browserOf(first));
    });

    it('counts for one address only, and shows none', async () => {
        const { get, signUp } = buildHarness();
        const { url } = await signUp(EMAIL);
        const cookies = cookiesOf(await get(url));

        expect(
            knownBrowserOf(cookies, 'other@example.test', SECRET),
        ).toBeNull();
        expect(knownBrowserOf(cookies, EMAIL, 'another-secret')).toBeNull();
        expect(knownBrowserOf(`${cookies}x`, EMAIL, SECRET)).toBeNull();
        expect(knownBrowserOf(null, EMAIL, SECRET)).toBeNull();
        expect(cookies).not.toContain('member');
    });
});
