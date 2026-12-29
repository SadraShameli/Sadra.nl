import 'server-only';
import { z } from 'zod';

import { environment } from '~/environment';
import { type CaptchaAction, TURNSTILE_ORIGIN } from '~/lib/captcha/captcha';
import { captureError } from '~/lib/observability/logger';
import { visitorAddress } from '~/lib/observability/visitorAddress';

export enum CaptchaVerdict {
    Passed = 'passed',
    Refused = 'refused',
    Unreachable = 'unreachable',
}

const LONGEST_TOKEN = 2048;
const WAIT_MS = 10_000;
const OUR_FAULTS: ReadonlySet<string> = new Set([
    'bad-request',
    'internal-error',
    'invalid-input-secret',
    'missing-input-secret',
]);

const answerSchema = z.object({
    action: z.string().optional(),
    'error-codes': z.array(z.string()).default([]),
    hostname: z.string().optional(),
    success: z.boolean(),
});

export async function verifyCaptcha(
    token: null | string | undefined,
    action: CaptchaAction,
    headers: Headers,
): Promise<CaptchaVerdict> {
    const secret = environment.TURNSTILE_SECRET_KEY;
    if (secret === undefined) return CaptchaVerdict.Passed;
    if (!token || token.length > LONGEST_TOKEN) return CaptchaVerdict.Refused;
    const address = visitorAddress(headers.get('x-forwarded-for'));
    try {
        const response = await fetch(
            `${TURNSTILE_ORIGIN}/turnstile/v0/siteverify`,
            {
                body: new URLSearchParams({
                    response: token,
                    secret,
                    ...(address !== null && { remoteip: address }),
                }),
                method: 'POST',
                signal: AbortSignal.timeout(WAIT_MS),
            },
        );
        const answer = answerSchema.parse(await response.json());
        const fault = answer['error-codes'].find((code) =>
            OUR_FAULTS.has(code),
        );
        if (fault !== undefined) throw new Error(`siteverify: ${fault}`);
        return answer.success &&
            answer.action === action &&
            answer.hostname ===
                new URL(environment.NEXT_PUBLIC_SERVER_URL).hostname
            ? CaptchaVerdict.Passed
            : CaptchaVerdict.Refused;
    } catch (error) {
        captureError(error, { tag: 'captcha.verify' });
        return CaptchaVerdict.Unreachable;
    }
}
