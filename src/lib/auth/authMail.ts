import 'server-only';
import { eq } from 'drizzle-orm';

import { chosenMailKind } from '~/lib/auth/mailChoice';
import { type EmailMessage, keepMail, signUpNoticeId } from '~/lib/email';
import type { EmailKind } from '~/lib/email/EmailKind';
import { captureError } from '~/lib/observability/logger';
import { db } from '~/server/db';
import { retryOnPoolConnectionTimeout } from '~/server/db/retryOnPoolConnectionTimeout';
import { mails } from '~/server/db/schemas/mail';
import { mailList } from '~/server/email/mail-list';

export async function forgetMailTo({
    email,
    id,
}: {
    readonly email: string;
    readonly id: string;
}): Promise<void> {
    try {
        await Promise.all([
            db.delete(mails).where(eq(mails.id, signUpNoticeId(id))),
            mailList(db).forgetReceiver(email),
        ]);
    } catch (error) {
        captureError(error, { fields: { userId: id }, tag: 'auth.mail' });
    }
}

export function keepAuthMail(message: EmailMessage): Promise<boolean> {
    return retryOnPoolConnectionTimeout(() => keepMail(db, message));
}

export function keepChosenMail(
    ordinary: EmailKind,
    write: (kind: EmailKind) => EmailMessage,
): Promise<boolean> {
    return keepAuthMail(write(chosenMailKind() ?? ordinary));
}
