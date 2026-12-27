import type { EmailLink } from '~/lib/auth/EmailLink';

import { sessionStorageOrNull } from '~/lib/browserStorage';

const PENDING_EMAIL_KEY = 'auth.pendingEmail.v1';

export interface PendingEmail {
    readonly email: string;
    readonly link: PendingLink;
    readonly sentAt: number;
}

export type PendingLink =
    EmailLink.PasswordReset | EmailLink.SignIn | EmailLink.Verification;

const listeners = new Set<() => void>();
const unstoredValues = new Map<string, string>();

export function savePendingEmail(pendingEmail: PendingEmail): void {
    const value = JSON.stringify(pendingEmail);
    if (isStored(value)) unstoredValues.delete(PENDING_EMAIL_KEY);
    else unstoredValues.set(PENDING_EMAIL_KEY, value);
    for (const notify of listeners) notify();
}

export function storedPendingEmail(): null | string {
    const unstoredValue = unstoredValues.get(PENDING_EMAIL_KEY);
    if (unstoredValue !== undefined) return unstoredValue;
    try {
        return sessionStorageOrNull()?.getItem(PENDING_EMAIL_KEY) ?? null;
    } catch {
        return null;
    }
}

export function subscribeToPendingEmail(onChange: () => void): () => void {
    listeners.add(onChange);
    return () => {
        listeners.delete(onChange);
    };
}

function isStored(value: string): boolean {
    const storage = sessionStorageOrNull();
    if (storage === null) return false;
    try {
        storage.setItem(PENDING_EMAIL_KEY, value);
        return true;
    } catch {
        return false;
    }
}
