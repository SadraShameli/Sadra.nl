import { TRPCError } from '@trpc/server';
import { getIP } from 'better-auth/api';
import { milliseconds } from 'date-fns';

import {
    authIpAddressOptions,
    visitorHeaders,
} from '~/lib/auth/rateLimitOptions';
import { ROOT_EMAIL } from '~/lib/auth/roles';
import { CaptchaAction } from '~/lib/captcha/captcha';
import { CaptchaVerdict, verifyCaptcha } from '~/lib/captcha/verifyCaptcha';
import { hashOf } from '~/lib/crypto/hashOf';
import { ContactFormEmail, fullMailKinds, keepMail } from '~/lib/email';
import { EmailKind } from '~/lib/email/EmailKind';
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
] as const;
const FIRST_MESSAGES = {
    bucket: 'contact:ip-month',
    max: 10,
    windowMs: milliseconds({ days: 31 }),
};

export const contactRouter = createTRPCRouter({
    send: publicProcedure
        .input(contactInputSchema)
        .mutation(async ({ ctx, input }) => {
            if (input.honeypot) return { ok: true };

            const verdict = await verifyCaptcha(
                input.captcha,
                CaptchaAction.Contact,
                ctx.headers,
            );
            if (verdict !== CaptchaVerdict.Passed) {
                throw new TRPCError(
                    verdict === CaptchaVerdict.Refused
                        ? {
                              code: 'FORBIDDEN',
                              message: errorText('captcha.refused'),
                          }
                        : {
                              code: 'SERVICE_UNAVAILABLE',
                              message: errorText('contact.sendFailed'),
                          },
                );
            }

            const ip =
                getIP(visitorHeaders(ctx.headers), {
                    advanced: { ipAddress: authIpAddressOptions },
                }) ?? 'unknown';
            try {
                const visitor = hashOf(ip);
                if (await isWithinContactLimits(visitor, input.email)) {
                    const [kind, full] = await Promise.all([
                        contactKind(visitor),
                        fullMailKinds(ctx.db),
                    ]);
                    const message = new ContactFormEmail(
                        ROOT_EMAIL,
                        input.name,
                        input.email,
                        ip,
                        input.message,
                        kind,
                    );
                    if (full.includes(message.kind)) {
                        throw new Error('There is no room for a message.');
                    }
                    if (await keepMail(ctx.db, message)) return { ok: true };
                }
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

async function contactKind(visitor: string): Promise<EmailKind> {
    return (await isWithinRateLimit({ ...FIRST_MESSAGES, key: visitor }))
        ? EmailKind.ContactForm
        : EmailKind.SpareContact;
}

async function isWithinContactLimits(
    visitor: string,
    email: string,
): Promise<boolean> {
    for (const limit of VISITOR_LIMITS) {
        if (!(await isWithinRateLimit({ ...limit, key: visitor })))
            return false;
    }
    return isWithinRateLimit({
        bucket: 'contact:email',
        key: hashOf(email.toLowerCase()),
        max: MESSAGES_PER_EMAIL,
        windowMs: HOUR_MS,
    });
}
