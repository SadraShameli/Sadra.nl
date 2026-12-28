import { describe, expect, it } from 'vitest';

import { EmailKind } from '~/lib/email/EmailKind';
import type { MailRules } from '~/server/email/mail-rules';
import { MAIL_RULES } from '~/server/email/rules';

const { kinds, mostADay }: MailRules<EmailKind> = MAIL_RULES;
const { budget } = MAIL_RULES;

const FOR_NEWCOMERS = [
    EmailKind.EmailVerification,
    EmailKind.NewcomerMagicLink,
    EmailKind.NewcomerPasswordReset,
];
const NOTICES = [
    EmailKind.DeviceCreated,
    EmailKind.LocationCreated,
    EmailKind.ReadingCreated,
    EmailKind.RecordingCreated,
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
    ...FOR_NEWCOMERS,
    EmailKind.SpareLink,
    EmailKind.SpareLoginLink,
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

    it('keep a part for members and for newcomers, and leave something', () => {
        const shareOf = (kind: EmailKind) => kinds[kind].share ?? 0;

        expect(sumOf(FOR_MEMBERS.map(shareOf))).toBeCloseTo(0.4);
        expect(sumOf(FOR_NEWCOMERS.map(shareOf))).toBeCloseTo(0.25);
        for (const kind of FOR_NEWCOMERS) {
            expect(shareOf(kind)).toBeGreaterThan(0);
        }
        expect(sumOf(Object.values(EmailKind).map(shareOf))).toBeCloseTo(0.9);
    });

    it('stop every kind without a part of its own before it takes all', () => {
        const kept = sumOf(
            Object.values(EmailKind).map((kind) =>
                Math.floor((kinds[kind].share ?? 0) * 200),
            ),
        );
        const others = Object.values(EmailKind).filter(
            (kind) => kinds[kind].share === undefined,
        );

        expect(others).toHaveLength(7);
        for (const kind of others) {
            expect(kinds[kind].mostAMonth).toBeLessThanOrEqual(
                (200 - kept) / 2,
            );
        }
    });

    it.each(NOTICES)('let %s take only what is kept for nobody', (kind) => {
        expect(kinds[kind].canWait).toBe(true);
        expect(kinds[kind].share).toBeUndefined();
    });

    it.each(WITH_A_LINK)(
        'never drop a mail of the kind %s that the door let in',
        (kind) => {
            expect(kinds[kind].mostToOneAnHour).toBeGreaterThan(20);
            expect(kinds[kind].mostADay).toBeGreaterThanOrEqual(100);
        },
    );

    it('never let strangers fill the door for everybody', () => {
        const all = Object.values(kinds).map((kind) => kind.mostADay);

        expect(sumOf(all)).toBeLessThan(mostADay);
    });

    it.each(WITH_A_LINK)(
        'forget a mail of the kind %s with its link',
        (kind) => {
            expect(kinds[kind].usefulForMs).toBeLessThanOrEqual(60 * 60 * 1000);
        },
    );

    it('keep a message until it is sent', () => {
        expect(kinds[EmailKind.ContactForm]).not.toHaveProperty('usefulForMs');
    });
});
