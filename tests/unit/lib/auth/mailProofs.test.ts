import { describe, expect, it, vi } from 'vitest';

import { buildHarness, sessionCookie } from './emailCodeHarness';

const EMAIL = 'member@example.test';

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
        await requestSignIn(EMAIL);
        const { url } = lastSent();

        keep.mockImplementationOnce(fail);
        await post('/sign-in/magic-link', { email: EMAIL });
        expect(sent).toHaveLength(1);
        expect(sessionCookie(await get(url))).not.toBe('');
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

    it('stores no proof of a mail that was not kept', async () => {
        const { post, tables } = buildHarness({
            keep: () => Promise.resolve(false),
        });
        await post('/sign-in/magic-link', { email: EMAIL });
        expect(tables.verification.map(({ value }) => value)).toEqual([
            JSON.stringify({ type: 'magic-link', email: EMAIL }),
        ]);
    });
});

describe('what the database keeps of a request', () => {
    it('holds no link, no code and no address to look it up by', async () => {
        const { post, requestSignIn, sent, signUp, tables } = buildHarness();
        const otp = await requestSignIn(EMAIL);
        await signUp('new@example.test');
        await post('/request-password-reset', { email: 'new@example.test' });

        const tokens = sent.map(
            ({ url }) =>
                new URL(url).searchParams.get('token') ??
                new URL(url).pathname.split('/').at(-1) ??
                '',
        );
        expect(tokens).toHaveLength(3);
        const kept = JSON.stringify(tables.verification);
        for (const secret of [...tokens, otp]) {
            expect(secret).not.toBe('');
            expect(kept).not.toContain(secret);
        }
        for (const { identifier } of tables.verification) {
            expect(identifier).toMatch(/^[\w-]{43}$/u);
        }
    });

    it('still takes a link from before that', async () => {
        const { get, lastSent, requestSignIn, tables } = buildHarness();
        await requestSignIn(EMAIL);
        const { url } = lastSent();
        const token = new URL(url).searchParams.get('token') ?? '';
        const named = [
            ['"type":"magic-link"', `magic-link:${token}`],
            [':0', `sign-in-otp-${EMAIL}`],
            ['', `newest-sign-in-link-${EMAIL}`],
        ] as const;
        for (const row of tables.verification) {
            row.identifier =
                named.find(([part]) => row.value.includes(part))?.[1] ?? '';
        }
        expect(sessionCookie(await get(url))).not.toBe('');
        expect(sessionCookie(await get(url))).toBe('');
    });
});

describe('two requests for one address at the same time', () => {
    it('leave the link of the last mail working', async () => {
        const first = Promise.withResolvers<boolean>();
        const keep = vi.fn(() => Promise.resolve(true));
        keep.mockImplementationOnce(() => first.promise);
        const { get, post, sent } = buildHarness({ keep });
        const ask = () => post('/sign-in/magic-link', { email: EMAIL });
        const both = [ask(), ask()];
        await vi.waitFor(() => {
            expect(keep).toHaveBeenCalledOnce();
        });
        first.resolve(true);
        await Promise.all(both);

        expect(sent).toHaveLength(2);
        const [older, newer] = sent;
        expect(sessionCookie(await get(older?.url ?? ''))).toBe('');
        expect(sessionCookie(await get(newer?.url ?? ''))).not.toBe('');
    });

    it('bring no used code back when the later one fails', async () => {
        const second = Promise.withResolvers<boolean>();
        const keep = vi.fn(() => Promise.resolve(true));
        const { post, requestSignIn } = buildHarness({ keep });
        const otp = await requestSignIn(EMAIL);
        keep.mockImplementationOnce(() => second.promise);
        const later = post('/sign-in/magic-link', { email: EMAIL });
        await vi.waitFor(() => {
            expect(keep).toHaveBeenCalledTimes(2);
        });
        const logIn = async () =>
            sessionCookie(
                await post('/sign-in/email-otp', { email: EMAIL, otp }),
            );
        expect(await logIn()).not.toBe('');
        second.resolve(false);
        await later;
        expect(await logIn()).toBe('');
    });
});
