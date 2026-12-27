import 'server-only';
import { and, eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';

import type { CodeEmailLink } from '~/lib/auth/mailProofs';

import {
    EMAIL_LINK_LIFETIME_SECONDS,
    type EmailLink,
} from '~/lib/auth/EmailLink';
import { type EmailMessage, keepMail } from '~/lib/email';
import { captureError } from '~/lib/observability/logger';
import { isWithinRateLimit } from '~/lib/observability/rate-limit';
import { db } from '~/server/db';
import { retryOnPoolConnectionTimeout } from '~/server/db/retryOnPoolConnectionTimeout';
import { user } from '~/server/db/schemas/auth';
import { mailList } from '~/server/email/mail-list';

const MONTH_MS = 31 * 24 * 60 * 60 * 1000;
const MOST_AT_ONCE = 5;

export const MOST_LINKS_A_MONTH = 25;

export async function forgetMailTo({
    email,
    id,
}: {
    readonly email: string;
    readonly id: string;
}): Promise<void> {
    try {
        await mailList(db).forgetReceiver(email);
    } catch (error) {
        captureError(error, { fields: { userId: id }, tag: 'auth.mail' });
    }
}

export async function isVerifiedAddress(email: string): Promise<boolean> {
    const found = await db
        .select({ id: user.id })
        .from(user)
        .where(
            and(
                eq(user.email, email.toLowerCase()),
                eq(user.emailVerified, true),
            ),
        )
        .limit(1);
    return found.length > 0;
}

export async function keepAuthMail(message: EmailMessage): Promise<void> {
    await retryOnPoolConnectionTimeout(() => keepMail(db, message));
}

export async function mayGetLink(
    link: CodeEmailLink | EmailLink.PasswordReset,
    email: string,
): Promise<boolean> {
    const key = createHash('sha256').update(email.toLowerCase()).digest('hex');
    return (
        (await isWithinRateLimit({
            bucket: `auth-mail-${link}`,
            key,
            max: MOST_AT_ONCE,
            windowMs: EMAIL_LINK_LIFETIME_SECONDS[link] * 1000,
        })) &&
        (await isWithinRateLimit({
            bucket: `auth-mail-${link}-month`,
            key,
            max: MOST_LINKS_A_MONTH,
            windowMs: MONTH_MS,
        }))
    );
}
