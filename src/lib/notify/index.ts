import 'server-only';
import { and, eq } from 'drizzle-orm';

import type { TextContext } from '~/lib/i18n/Translator';
import type { EventType } from '~/lib/notify/types';

import { type EmailMessage, keepMail } from '~/lib/email';
import { DEFAULT_LOCALE } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import { captureError } from '~/lib/observability/logger';
import { type db, notificationPreference, user } from '~/server/db';

const SUBSCRIBER_TEXT = textIn(DEFAULT_LOCALE, 'email');

type EmailFactory = (text: TextContext<'email'>, to: string) => EmailMessage;

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function scheduleFanOut(
    transaction: Transaction,
    eventType: EventType,
    factory: EmailFactory,
    tag: string,
): Promise<void> {
    try {
        await transaction.transaction((savepoint) =>
            fanOutEvent(savepoint, eventType, factory),
        );
    } catch (error: unknown) {
        captureError(error, { fields: { eventType }, tag });
    }
}

async function fanOutEvent(
    transaction: Transaction,
    eventType: EventType,
    factory: EmailFactory,
): Promise<void> {
    const subscribers = await transaction
        .select({ email: user.email })
        .from(notificationPreference)
        .innerJoin(user, eq(user.id, notificationPreference.userId))
        .where(
            and(
                eq(notificationPreference.eventType, eventType),
                eq(notificationPreference.enabled, true),
            ),
        );
    for (const { email } of subscribers) {
        await keepMail(transaction, factory(SUBSCRIBER_TEXT, email));
    }
}
