import { TRPCError } from '@trpc/server';
import { getIP } from 'better-auth/api';
import { milliseconds } from 'date-fns';
import { createHash } from 'node:crypto';

import { authIpAddressOptions } from '~/lib/auth/rateLimitOptions';
import { ROOT_EMAIL } from '~/lib/auth/roles';
import { ContactFormEmail, keepMail } from '~/lib/email';
import { errorText } from '~/lib/i18n/ErrorText';
import { captureError } from '~/lib/observability/logger';
import { isWithinRateLimit } from '~/lib/observability/rate-limit';
import { contactInputSchema } from '~/lib/schemas/contact';
import { createTRPCRouter, publicProcedure } from '~/server/api/trpc';

const HOUR_MS = milliseconds({ hours: 1 });
const MESSAGES_PER_EMAIL = 3;
const VISITOR_LIMITS = [
    { bucket: 'contact:ip', max: 5, windowMs: HOUR_MS },
    { bucket: 'contact:ip-day', max: 8, windowMs: milliseconds({ days: 1 }) },
    {
        bucket: 'contact:ip-month',
        max: 20,
        windowMs: milliseconds({ days: 31 }),
    },
] as const;

export const contactRouter = createTRPCRouter({
    send: publicProcedure
        .input(contactInputSchema)
        .mutation(async ({ ctx, input }) => {
            if (input.honeypot) return { ok: true };

            const ip =
                getIP(ctx.headers, {
                    advanced: { ipAddress: authIpAddressOptions },
                }) ?? 'unknown';
            try {
                const isReceived =
                    (await isWithinContactLimits(ip, input.email)) &&
                    (await keepMail(
                        ctx.db,
                        new ContactFormEmail(
                            ROOT_EMAIL,
                            input.name,
                            input.email,
                            ip,
                            input.message,
                        ),
                    ));
                if (isReceived) return { ok: true };
            } catch (error) {
                captureError(error, { tag: 'contact.send' });
                throw new TRPCError({
                    cause: error,
                    code: 'INTERNAL_SERVER_ERROR',
                    message: errorText('contact.sendFailed'),
                });
            }
            throw new TRPCError({
                code: 'TOO_MANY_REQUESTS',
                message: errorText('contact.tooMany'),
            });
        }),
});

async function isWithinContactLimits(
    ip: string,
    email: string,
): Promise<boolean> {
    for (const limit of VISITOR_LIMITS) {
        if (!(await isWithinRateLimit({ ...limit, key: ip }))) return false;
    }
    return isWithinRateLimit({
        bucket: 'contact:email',
        key: createHash('sha256').update(email.toLowerCase()).digest('hex'),
        max: MESSAGES_PER_EMAIL,
        windowMs: HOUR_MS,
    });
}
