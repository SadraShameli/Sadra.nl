import { getIP } from 'better-auth/api';

import type { RequestLimit } from '~/lib/observability/requestCounts';

import { EmailLink } from '~/lib/auth/EmailLink';
import { isKnownBrowser } from '~/lib/auth/knownBrowser';
import { authIpAddressOptions } from '~/lib/auth/rateLimitOptions';
import { hashOf } from '~/lib/crypto/hashOf';
import { EmailKind } from '~/lib/email/EmailKind';

export type AskedLink =
    | EmailLink.PasswordReset
    | EmailLink.SignIn
    | EmailLink.Verification;

export interface MailAsker {
    readonly address: string;
    readonly ip: null | string;
    readonly isKnown: boolean;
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
const FOR_NEWCOMERS = {
    [EmailLink.PasswordReset]: EmailKind.NewcomerPasswordReset,
    [EmailLink.SignIn]: EmailKind.NewcomerMagicLink,
    [EmailLink.Verification]: EmailKind.EmailVerification,
} as const;
export const SPARE = {
    [EmailLink.PasswordReset]: EmailKind.SpareLink,
    [EmailLink.SignIn]: EmailKind.SpareLoginLink,
    [EmailLink.Verification]: EmailKind.SpareLink,
} as const;

export function askerOf(
    request: Request | undefined,
    link: AskedLink,
    email: string,
    secret: string,
): MailAsker {
    const address = email.toLowerCase();
    return {
        address,
        ip:
            request === undefined
                ? null
                : getIP(request, {
                      advanced: { ipAddress: authIpAddressOptions },
                  }),
        isKnown:
            link !== EmailLink.Verification &&
            request !== undefined &&
            isKnownBrowser(request.headers, address, secret),
        link,
    };
}

export function doorLimits({
    address,
    ip,
    isKnown,
    link,
}: MailAsker): readonly RequestLimit[] {
    const one = `${link} ${address}`;
    if (isKnown) {
        return [
            limit('known-hour', one, 5, HOUR_MS),
            limit('known-day', one, 10, DAY_MS),
        ];
    }
    return [
        ...(ip === null
            ? []
            : [
                  limit('one-day', `${ip} ${one}`, 5, DAY_MS),
                  limit('visitor-hour', ip, 15, HOUR_MS),
                  limit('visitor-day', ip, 30, DAY_MS),
              ]),
        limit('address-day', one, 10, DAY_MS),
    ];
}

export function newAddressLimits(address: string): readonly RequestLimit[] {
    return [
        limit('new-address-hour', address.toLowerCase(), 3, HOUR_MS),
        limit('new-address-day', address.toLowerCase(), 5, DAY_MS),
    ];
}

export function ownLimits(session: string): readonly RequestLimit[] {
    return [
        limit('own-hour', session, 5, HOUR_MS),
        limit('own-day', session, 10, DAY_MS),
    ];
}

export async function isWithinAll(
    limits: readonly RequestLimit[],
    isWithin: Counter,
): Promise<boolean> {
    for (const one of limits) {
        if (!(await isWithin(one))) return false;
    }
    return true;
}

export async function mailKindOf(
    { address, ip, isKnown, link }: MailAsker,
    full: readonly string[],
    isWithin: Counter,
): Promise<EmailKind | null> {
    const perVisitor = (name: string, max: number) =>
        ip === null ? [] : [limit(name, ip, max, MONTH_MS)];
    if (isKnown && link !== EmailLink.Verification) {
        const kind = FOR_KNOWN[link];
        const limits = [
            limit('known-month', `${link} ${address}`, 15, MONTH_MS),
            ...perVisitor('known-visitor-month', 20),
        ];
        if (!full.includes(kind) && (await isWithinAll(limits, isWithin))) {
            return kind;
        }
    }
    const kind = FOR_NEWCOMERS[link];
    if (
        !full.includes(kind) &&
        (await isWithinAll(perVisitor('newcomer-month', 8), isWithin))
    ) {
        return kind;
    }
    return full.includes(SPARE[link]) ? null : SPARE[link];
}

export async function ownMailKindOf(
    kind: OwnMailKind,
    address: string,
    isWithin: Counter,
): Promise<EmailKind> {
    const own = limit(`${kind}-month`, address.toLowerCase(), 5, MONTH_MS);
    return (await isWithin(own)) ? kind : EmailKind.SpareLink;
}

function limit(
    name: string,
    of: string,
    max: number,
    windowMs: number,
): RequestLimit {
    return { bucket: `auth-mail-${name}`, key: hashOf(of), max, windowMs };
}
