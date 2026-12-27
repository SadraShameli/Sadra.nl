'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { z } from 'zod';

import { EmailLink } from '~/lib/auth/EmailLink';
import { emailSchema } from '~/lib/schemas/auth';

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

const pendingEmailSchema = z.object({
    email: emailSchema,
    link: z.enum([
        EmailLink.PasswordReset,
        EmailLink.SignIn,
        EmailLink.Verification,
    ]),
    sentAt: z.number().int().nonnegative(),
});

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

function parsePendingEmail(value: null | string): null | PendingEmail {
    if (value === null) return null;
    try {
        return pendingEmailSchema.safeParse(JSON.parse(value)).data ?? null;
    } catch {
        return null;
    }
}

function unknownOnServer(): undefined {
    return;
}
