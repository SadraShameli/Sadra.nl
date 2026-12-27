import { describe, expect, it } from 'vitest';

import { EmailVerificationEmail } from '~/lib/email/messages/email-verification';
import { MagicLinkEmail } from '~/lib/email/messages/magic-link';
import { PasswordResetEmail } from '~/lib/email/messages/password-reset';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import { SITE_NAME } from '~/lib/site/siteName';

import { htmlOf, textOf } from '~tests/stubs/renderedEmail';

const TEXT = textIn(Locale.English, 'email');
const URL = 'https://sadra.nl/api/auth/link?token=abc';
const CODE = '481920';
const SIGN_UP = { at: new Date('2026-12-24T00:10:00Z'), code: CODE };

describe('authentication link lifetimes in email copy', () => {
    it('states the five-minute sign-in link lifetime', async () => {
        const html = await htmlOf(
            new MagicLinkEmail(TEXT, 'a@b.test', URL, CODE),
        );
        expect(html).toContain('This link expires 5 minutes after the request');
        expect(html).not.toContain('24 hours');
    });

    it('keeps the one-hour link apart from the five-minute code', async () => {
        const html = await htmlOf(
            new EmailVerificationEmail(TEXT, 'a@b.test', URL, SIGN_UP),
        );
        expect(html).toContain('This link expires 1 hour after the request');
        expect(html).toContain('The code expires 5 minutes after the request');
        expect(html).not.toContain('24 hours');
    });

    it('states the one-hour reset link lifetime', async () => {
        const html = await htmlOf(
            new PasswordResetEmail(TEXT, 'a@b.test', URL),
        );
        expect(html).toContain('This link expires 1 hour after the request');
    });
});

describe('codes in email copy', () => {
    it.each([
        new MagicLinkEmail(TEXT, 'a@b.test', URL, CODE),
        new EmailVerificationEmail(TEXT, 'a@b.test', URL, SIGN_UP),
    ])('shows an unbroken code outside the subject', async (email) => {
        const [html, text] = await Promise.all([htmlOf(email), textOf(email)]);
        expect(html).toContain(`>${CODE}<`);
        expect(text).toMatch(new RegExp(`code to [^:]+:\\s+${CODE}\\s`, 'u'));
        expect(email.subject).not.toContain(CODE);
    });

    it('leaves the code out when the link changes an address', async () => {
        const text = await textOf(
            new EmailVerificationEmail(TEXT, 'a@b.test', URL, null),
        );
        expect(text).not.toMatch(/\bcode\b/iu);
    });
});

describe('a sign-up by somebody else', () => {
    it('names the sign-up and offers the way that removes its access', async () => {
        const text = await textOf(
            new EmailVerificationEmail(TEXT, 'a@b.test', URL, SIGN_UP),
        );
        const line = text.replaceAll(/\s+/gu, ' ');
        expect(line).toContain(
            `An account for a@b.test was created on ${SITE_NAME} on 24 December 2026 at 00:10 UTC.`,
        );
        expect(line).toContain(
            'Wasn’t you? Don’t use the link or the code: whoever created the account could then log in with your address. You can ignore this email. To use the account yourself,',
        );
        expect(line).toContain('/en/login/email');
    });

    it('says it all in Dutch and links to the Dutch page', async () => {
        const text = await textOf(
            new EmailVerificationEmail(
                textIn(Locale.Dutch, 'email'),
                'a@b.test',
                URL,
                SIGN_UP,
            ),
        );
        const line = text.replaceAll(/\s+/gu, ' ');
        expect(line).toContain(
            `Op 24 december 2026 om 00:10 UTC is op ${SITE_NAME} een account aangemaakt voor a@b.test.`,
        );
        expect(line).toContain('Deze link verloopt 1 uur na de aanvraag.');
        expect(line).toContain('De code verloopt 5 minuten na de aanvraag');
        expect(line).toContain('/nl/inloggen/e-mail');
        expect(line).not.toMatch(/\b(?:the|your|expires)\b/iu);
    });

    it('says nothing about a sign-up when an address changes', async () => {
        const text = await textOf(
            new EmailVerificationEmail(TEXT, 'a@b.test', URL, null),
        );
        expect(text).not.toContain('was added.');
        expect(text).toContain('safely ignore');
    });
});
