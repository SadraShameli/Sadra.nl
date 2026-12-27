import 'server-only';
import { eq } from 'drizzle-orm';

import type { EmailKind } from '~/lib/email/EmailKind';

import { environment } from '~/environment';
import {
    type AskedLink,
    askerOf,
    isWithinAll,
    mailKindOf,
    newAddressLimits,
    type OwnMailKind,
    ownMailKindOf,
    SPARE,
} from '~/lib/auth/mailDoor';
import {
    type EmailMessage,
    fullMailKinds,
    keepMail,
    signUpNoticeId,
} from '~/lib/email';
import { captureError } from '~/lib/observability/logger';
import { isWithinRateLimit } from '~/lib/observability/rate-limit';
import { isStillWithin } from '~/lib/observability/requestCounts';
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
        await db.delete(mails).where(eq(mails.id, signUpNoticeId(id)));
        await mailList(db).forgetReceiver(email);
    } catch (error) {
        captureError(error, { fields: { userId: id }, tag: 'auth.mail' });
    }
}

export function keepAuthMail(message: EmailMessage): Promise<boolean> {
    return retryOnPoolConnectionTimeout(() => keepMail(db, message));
}

export async function keepLinkMail(
    link: AskedLink,
    to: string,
    request: Request | undefined,
    write: (kind: EmailKind) => EmailMessage,
): Promise<boolean> {
    const asker = askerOf(request, link, to, environment.AUTH_SECRET);
    const kind = await mailKindOf(
        asker,
        await fullMailKinds(db),
        isStillWithin,
    );
    return keepAuthMail(write(kind ?? SPARE[link]));
}

export async function keepOwnMail(
    kind: OwnMailKind,
    to: string,
    write: (kind: EmailKind) => EmailMessage,
): Promise<boolean> {
    return keepAuthMail(
        write(await ownMailKindOf(kind, to, isWithinRateLimit)),
    );
}

export function mayMailNewAddress(address: string): Promise<boolean> {
    return isWithinAll(newAddressLimits(address), isWithinRateLimit);
}
