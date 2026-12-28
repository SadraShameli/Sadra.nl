import 'server-only';
import { kindsWithoutRoom } from '~/server/email/mail-budget';
import { MAIL_RULES } from '~/server/email/rules';

export function fullMailKinds(
    db: Parameters<typeof kindsWithoutRoom>[0],
): Promise<readonly string[]> {
    return kindsWithoutRoom(db, MAIL_RULES, new Date());
}
