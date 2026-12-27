import type { MailRules } from '~/server/email/mail-rules';

import { describe, expect, it } from 'vitest';

import { EmailKind } from '~/lib/email/EmailKind';
import { MAIL_RULES } from '~/server/email/rules';

const { kinds, mostADay }: MailRules<EmailKind> = MAIL_RULES;
const { budget } = MAIL_RULES;

const ASKED_BY_STRANGERS = [
    EmailKind.ContactForm,
    EmailKind.EmailVerification,
    EmailKind.NewcomerMagicLink,
    EmailKind.NewcomerPasswordReset,
    EmailKind.SignUpNotification,
];
const FOR_MEMBERS = [
    EmailKind.MagicLink,
    EmailKind.PasswordReset,
    EmailKind.EmailChange,
    EmailKind.AccountDeletion,
];
const WITH_A_LINK = [
    ...FOR_MEMBERS,
    EmailKind.EmailVerification,
    EmailKind.NewcomerMagicLink,
    EmailKind.NewcomerPasswordReset,
];

function sumOf(numbers: readonly number[]): number {
    return numbers.reduce((sum, number) => sum + number, 0);
}

describe('the limits for mail', () => {
    it('stay under the free plan', () => {
        expect(budget.mostAMonth).toBe(200);
    });

    it('know every kind, those of members first', () => {
        expect(Object.keys(kinds).slice(0, FOR_MEMBERS.length)).toEqual(
            FOR_MEMBERS,
        );
        expect(new Set(Object.keys(kinds))).toEqual(
            new Set(Object.values(EmailKind)),
        );
    });

    it('keep a part for members and leave something for the rest', () => {
        const shares = Object.values(kinds).map(({ share = 0 }) => share);
        const forMembers = FOR_MEMBERS.map((kind) => kinds[kind].share ?? 0);

        expect(sumOf(forMembers)).toBeCloseTo(0.45);
        expect(sumOf(shares)).toBeLessThan(0.8);
    });

    it('never let strangers fill the door for everybody', () => {
        const all = Object.values(kinds).map((kind) => kind.mostADay);

        expect(sumOf(all)).toBeLessThan(mostADay);
        for (const kind of ASKED_BY_STRANGERS) {
            expect(kinds[kind].mostADay).toBeLessThanOrEqual(20);
        }
    });

    it.each(WITH_A_LINK)('forget a mail of the kind %s with its link', (kind) => {
        expect(kinds[kind].usefulForMs).toBeLessThanOrEqual(60 * 60 * 1000);
    });

    it('keep a message until it is sent', () => {
        expect(kinds[EmailKind.ContactForm]).not.toHaveProperty('usefulForMs');
    });
});
