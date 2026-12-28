'use client';

import { useMemo, useSyncExternalStore } from 'react';

import { EmailLink } from '~/lib/auth/EmailLink';

import {
    type PendingEmail,
    type PendingLink,
    storedPendingEmail,
    subscribeToPendingEmail,
} from './pendingEmailStore';

export {
    type PendingEmail,
    type PendingLink,
    savePendingEmail,
} from './pendingEmailStore';

const PENDING_LINKS: ReadonlySet<unknown> = new Set<PendingLink>([
    EmailLink.PasswordReset,
    EmailLink.SignIn,
    EmailLink.Verification,
]);

export function usePendingEmail(
    links: readonly PendingLink[],
): null | PendingEmail | undefined {
    const value = useSyncExternalStore(
        subscribeToPendingEmail,
        storedPendingEmail,
        unknownOnServer,
    );
    const pendingEmail = useMemo(
        () => (value === undefined ? undefined : parsePendingEmail(value)),
        [value],
    );
    return pendingEmail && !links.includes(pendingEmail.link)
        ? null
        : pendingEmail;
}

function isPendingEmail(value: unknown): value is PendingEmail {
    return (
        typeof value === 'object' &&
        value !== null &&
        'email' in value &&
        typeof value.email === 'string' &&
        value.email.includes('@') &&
        'link' in value &&
        PENDING_LINKS.has(value.link) &&
        'sentAt' in value &&
        Number.isSafeInteger(value.sentAt)
    );
}

function parsePendingEmail(value: null | string): null | PendingEmail {
    if (value === null) return null;
    try {
        const stored: unknown = JSON.parse(value);
        return isPendingEmail(stored) ? stored : null;
    } catch {
        return null;
    }
}

function unknownOnServer(): undefined {
    return;
}
