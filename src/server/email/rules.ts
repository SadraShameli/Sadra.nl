import type { MailRules } from './mail-rules';

import {
    EMAIL_LINK_LIFETIME_SECONDS,
    EmailLink,
} from '~/lib/auth/EmailLink';
import { EmailKind } from '~/lib/email/EmailKind';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const LINK = { mostADay: 100, mostToOneAnHour: 100 };
const LOGIN_LINK = { ...LINK, usefulForMs: lifetimeOf(EmailLink.SignIn) };
const ACCOUNT_LINK = {
    ...LINK,
    usefulForMs: lifetimeOf(EmailLink.PasswordReset),
};
const NOTICE = {
    canWait: true,
    mostADay: 10,
    mostAMonth: 4,
    mostToOneAnHour: 10,
    usefulForMs: 3 * DAY_MS,
};

export const MAIL_RULES = {
    budget: { mostADay: 20, mostAMonth: 200 },
    kinds: {
        [EmailKind.MagicLink]: { ...LOGIN_LINK, share: 0.2 },
        [EmailKind.PasswordReset]: { ...ACCOUNT_LINK, share: 0.1 },
        [EmailKind.EmailChange]: { ...ACCOUNT_LINK, share: 0.05 },
        [EmailKind.AccountDeletion]: { ...ACCOUNT_LINK, share: 0.05 },
        [EmailKind.EmailVerification]: { ...ACCOUNT_LINK, share: 0.1 },
        [EmailKind.NewcomerMagicLink]: { ...LOGIN_LINK, share: 0.1 },
        [EmailKind.NewcomerPasswordReset]: { ...ACCOUNT_LINK, share: 0.05 },
        [EmailKind.SpareLoginLink]: {
            ...LOGIN_LINK,
            mostAMonth: 15,
            share: 0.05,
        },
        [EmailKind.SpareLink]: { ...ACCOUNT_LINK, mostAMonth: 5 },
        [EmailKind.LoudnessAlert]: {
            mostADay: 10,
            mostToOneAnHour: 3,
            share: 0.05,
            usefulForMs: DAY_MS,
        },
        [EmailKind.ContactForm]: {
            mostADay: 50,
            mostToOneAnHour: 50,
            share: 0.15,
        },
        [EmailKind.SpareContact]: {
            mostADay: 20,
            mostAMonth: 5,
            mostToOneAnHour: 20,
        },
        [EmailKind.SignUpNotification]: {
            canWait: true,
            mostADay: 50,
            mostAMonth: 10,
            mostToOneAnHour: 50,
        },
        [EmailKind.RecordingCreated]: NOTICE,
        [EmailKind.DeviceCreated]: NOTICE,
        [EmailKind.LocationCreated]: NOTICE,
        [EmailKind.ReadingCreated]: NOTICE,
    },
    mostADay: 1200,
} as const satisfies MailRules<EmailKind>;

function lifetimeOf(link: EmailLink): number {
    return EMAIL_LINK_LIFETIME_SECONDS[link] * 1000;
}
