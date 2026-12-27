import { describe, expect, it, vi } from 'vitest';

import { isWithinAll, newAddressLimits } from '~/lib/auth/mailDoor';

import { RequestCounter } from '~tests/stubs/RequestCounter';

import { buildHarness, sessionCookie } from './emailCodeHarness';

const EMAIL = 'member@example.test';
const NEW_EMAIL = 'new@example.test';

vi.mock('server-only', () => ({}));

describe('a new login link', () => {
    it.each([
        ['is refused', () => Promise.resolve(false)],
        ['cannot be written', () => Promise.reject(new Error('no database'))],
    ])('leaves the last one working when its mail %s', async (_, fail) => {
        const keep = vi.fn(() => Promise.resolve(true));
        const { get, lastSent, post, requestSignIn, sent } = buildHarness({
            keep,
        });
        const code = await requestSignIn(EMAIL);
        const { url } = lastSent();

        keep.mockImplementationOnce(fail);
        await post('/sign-in/magic-link', { email: EMAIL });
        expect(sent).toHaveLength(1);

        const byLink = await get(url);
        expect(sessionCookie(byLink)).not.toBe('');
        const again = await requestSignIn(EMAIL);
        expect(again).not.toBe(code);
    });

    it('leaves the last code working too', async () => {
        const keep = vi.fn(() => Promise.resolve(true));
        const { post, requestSignIn } = buildHarness({ keep });
        const otp = await requestSignIn(EMAIL);
        keep.mockResolvedValueOnce(false);
        await post('/sign-in/magic-link', { email: EMAIL });

        const response = await post('/sign-in/email-otp', {
            email: EMAIL,
            otp,
        });
        expect(sessionCookie(response)).not.toBe('');
    });

    it('keeps nothing of a first link that was not mailed', async () => {
        const { post, tables } = buildHarness({
            keep: () => Promise.resolve(false),
        });
        await post('/sign-in/magic-link', { email: EMAIL });
        expect(
            tables.verification.filter(
                ({ identifier }) => !identifier.startsWith('magic-link:'),
            ),
        ).toEqual([]);
    });
});

describe('the link that approves a new address', () => {
    it('sends no mail each time it is opened', async () => {
        const counter = new RequestCounter();
        const { get, lastSent, post, sent, signUp } = buildHarness({
            mayMailNewAddress: (address) =>
                isWithinAll(newAddressLimits(address), counter.consume),
        });
        const { url } = await signUp(EMAIL);
        const cookie = sessionCookie(await get(url));
        await post('/change-email', { newEmail: NEW_EMAIL }, cookie);
        const approval = lastSent();
        expect(approval.to).toBe(EMAIL);

        for (let time = 0; time < 6; time += 1) {
            await get(approval.url, cookie);
        }
        expect(sent.filter(({ to }) => to === NEW_EMAIL)).toHaveLength(3);
    });
});
