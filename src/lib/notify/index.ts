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
    const attempt = async <Result>(
        work: (savepoint: Transaction) => Promise<Result>,
        userId?: string,
    ): Promise<null | Result> => {
        try {
            return await transaction.transaction(work);
        } catch (error: unknown) {
            captureError(error, { fields: { eventType, userId }, tag });
            return null;
        }
    };
    const subscribers = await attempt((savepoint) =>
        subscribersOf(savepoint, eventType),
    );
    for (const { email, userId } of subscribers ?? []) {
        await attempt(
            (savepoint) => keepMail(savepoint, factory(SUBSCRIBER_TEXT, email)),
            userId,
        );
    }
}

function subscribersOf(transaction: Transaction, eventType: EventType) {
    return transaction
        .select({ email: user.email, userId: user.id })
        .from(notificationPreference)
        .innerJoin(user, eq(user.id, notificationPreference.userId))
        .where(
            and(
                eq(notificationPreference.eventType, eventType),
                eq(notificationPreference.enabled, true),
            ),
        );
}
