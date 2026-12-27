import 'server-only';
import type { EmailKind } from '~/lib/email/EmailKind';
import type { EmailMessage } from '~/lib/email/message';

import { logger } from '~/lib/observability/logger';
import { mailSettings } from '~/server/email/mail';
import { MailQueue } from '~/server/email/mail-queue';
import { MAIL_RULES } from '~/server/email/rules';

type MailQueueDatabase = Parameters<MailQueue<EmailKind>['add']>[0];

const queue = new MailQueue<EmailKind>(MAIL_RULES);

export async function keepMail(
    db: MailQueueDatabase,
    message: EmailMessage,
): Promise<boolean> {
    const settings = mailSettings();
    if (settings === null) {
        throw new Error('This site has no settings to send mail with.');
    }
    const { id, kind, replyTo, subject, to } = message;
    const isKept = await queue.add(db, {
        content: message.content(),
        from: settings.from,
        headers: message.headers(),
        id,
        kind,
        subject,
        to,
        ...(replyTo !== null && { replyTo }),
    });
    if (!isKept) {
        logger.info('A mail was not kept: its limit is reached.', { kind });
    }
    return isKept;
}
