import type { MailRules } from './mail-rules';

import {
    EMAIL_LINK_LIFETIME_SECONDS,
    EmailLink,
} from '~/lib/auth/EmailLink';
import { EmailKind } from '~/lib/email/EmailKind';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const LOGIN_LINK = {
    mostToOneAnHour: 30,
    usefulForMs: lifetimeOf(EmailLink.SignIn),
};
const PASSWORD_LINK = {
    mostToOneAnHour: 30,
    usefulForMs: lifetimeOf(EmailLink.PasswordReset),
};
const NOTICE = {
    canWait: true,
    mostADay: 10,
    mostToOneAnHour: 10,
    usefulForMs: 3 * DAY_MS,
};

export const MAIL_RULES = {
    budget: { mostADay: 20, mostAMonth: 200 },
    kinds: {
        [EmailKind.MagicLink]: { ...LOGIN_LINK, mostADay: 40, share: 0.2 },
        [EmailKind.PasswordReset]: {
            ...PASSWORD_LINK,
            mostADay: 30,
            share: 0.15,
        },
        [EmailKind.EmailChange]: {
            mostADay: 20,
            mostToOneAnHour: 12,
            share: 0.05,
            usefulForMs: lifetimeOf(EmailLink.EmailChange),
        },
        [EmailKind.AccountDeletion]: {
            mostADay: 20,
            mostToOneAnHour: 12,
            share: 0.05,
            usefulForMs: lifetimeOf(EmailLink.AccountDeletion),
        },
        [EmailKind.EmailVerification]: {
            mostADay: 20,
            mostToOneAnHour: 30,
            share: 0.1,
            usefulForMs: lifetimeOf(EmailLink.Verification),
        },
        [EmailKind.NewcomerMagicLink]: { ...LOGIN_LINK, mostADay: 15 },
        [EmailKind.NewcomerPasswordReset]: { ...PASSWORD_LINK, mostADay: 10 },
        [EmailKind.LoudnessAlert]: {
            mostADay: 10,
            mostToOneAnHour: 3,
            share: 0.05,
            usefulForMs: DAY_MS,
        },
        [EmailKind.ContactForm]: {
            mostADay: 20,
            mostToOneAnHour: 20,
            share: 0.15,
        },
        [EmailKind.SignUpNotification]: {
            canWait: true,
            mostADay: 20,
            mostToOneAnHour: 20,
        },
        [EmailKind.RecordingCreated]: NOTICE,
        [EmailKind.DeviceCreated]: NOTICE,
        [EmailKind.LocationCreated]: NOTICE,
        [EmailKind.ReadingCreated]: NOTICE,
    },
    mostADay: 300,
} as const satisfies MailRules<EmailKind>;

function lifetimeOf(link: EmailLink): number {
    return EMAIL_LINK_LIFETIME_SECONDS[link] * 1000;
}
