import type { RequestLimit } from '~/lib/observability/requestCounts';

import { EmailLink } from '~/lib/auth/EmailLink';
import { hashOf } from '~/lib/crypto/hashOf';
import { EmailKind } from '~/lib/email/EmailKind';

export type Admission =
    | { readonly kind: EmailKind }
    | { readonly kind: null; readonly limit: null | RequestLimit };

export type AskedLink =
    | EmailLink.PasswordReset
    | EmailLink.SignIn
    | EmailLink.Verification;

export interface MailAsker {
    readonly address: string;
    readonly browser: null | string;
    readonly ip: null | string;
    readonly link: AskedLink;
}

export type OwnMailKind = EmailKind.AccountDeletion | EmailKind.EmailChange;

type Counter = (limit: RequestLimit) => Promise<boolean>;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MONTH_MS = 31 * DAY_MS;

const FOR_KNOWN = {
    [EmailLink.PasswordReset]: EmailKind.PasswordReset,
    [EmailLink.SignIn]: EmailKind.MagicLink,
} as const;
export const FOR_NEWCOMERS = {
    [EmailLink.PasswordReset]: EmailKind.NewcomerPasswordReset,
    [EmailLink.SignIn]: EmailKind.NewcomerMagicLink,
    [EmailLink.Verification]: EmailKind.EmailVerification,
} as const;
const SPARE = {
    [EmailLink.PasswordReset]: EmailKind.SpareLink,
    [EmailLink.SignIn]: EmailKind.SpareLoginLink,
    [EmailLink.Verification]: EmailKind.SpareLink,
} as const;

export async function admitLink(
    { address, browser, ip, link }: MailAsker,
    full: readonly string[],
    isWithin: Counter,
): Promise<Admission> {
    const one = `${link} ${address}`;
    if (browser !== null && link !== EmailLink.Verification) {
        const kind = FOR_KNOWN[link];
        const over = await firstOver(
            [
                limit('browser-month', `${browser} ${one}`, 15, MONTH_MS),
                limit('member-month', one, 20, MONTH_MS),
                ...(ip === null
                    ? []
                    : [limit('member-visitor-month', ip, 20, MONTH_MS)]),
            ],
            isWithin,
        );
        if (over === null && !full.includes(kind)) return { kind };
    }
    if (ip !== null) {
        const over = await firstOver(
            [
                limit('one-day', `${ip} ${one}`, 5, DAY_MS),
                limit('visitor-hour', ip, 15, HOUR_MS),
                limit('visitor-day', ip, 30, DAY_MS),
            ],
            isWithin,
        );
        if (over !== null) return { kind: null, limit: over };
        if (await isWithin(limit('newcomer-month', ip, 8, MONTH_MS))) {
            const kind = FOR_NEWCOMERS[link];
            return full.includes(kind) ? spare(SPARE[link], full) : { kind };
        }
    }
    const addressDay = limit('address-day', one, 10, DAY_MS);
    return (await isWithin(addressDay))
        ? spare(SPARE[link], full)
        : { kind: null, limit: addressDay };
}

export async function admitOwn(
    kind: OwnMailKind,
    userId: string,
    full: readonly string[],
    isWithin: Counter,
): Promise<Admission> {
    const day = limit('own-day', userId, 6, DAY_MS);
    if (!(await isWithin(day))) return { kind: null, limit: day };
    const isFirst = await isWithin(limit(`${kind}-month`, userId, 4, MONTH_MS));
    return isFirst && !full.includes(kind)
        ? { kind }
        : spare(EmailKind.SpareLink, full);
}

async function firstOver(
    limits: readonly RequestLimit[],
    isWithin: Counter,
): Promise<null | RequestLimit> {
    for (const one of limits) {
        if (!(await isWithin(one))) return one;
    }
    return null;
}

function limit(
    name: string,
    of: string,
    max: number,
    windowMs: number,
): RequestLimit {
    return { bucket: `auth-mail-${name}`, key: hashOf(of), max, windowMs };
}

function spare(kind: EmailKind, full: readonly string[]): Admission {
    return full.includes(kind) ? { kind: null, limit: null } : { kind };
}
