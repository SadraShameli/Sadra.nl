import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';

import type { AuthContext } from 'better-auth';
import { generateRandomString } from 'better-auth/crypto';
import { z } from 'zod';

import { signedLinkEmail } from '~/lib/auth/emailChangeToken';
import {
    EMAIL_CODE_LENGTH,
    EMAIL_LINK_LIFETIME_SECONDS,
    EmailLink,
} from '~/lib/auth/EmailLink';
import { retryOnPoolConnectionTimeout } from '~/server/db/retryOnPoolConnectionTimeout';

export type CodeEmailLink = EmailLink.SignIn | EmailLink.Verification;

const EMAIL_CODE_TYPE = {
    [EmailLink.SignIn]: 'sign-in',
    [EmailLink.Verification]: 'email-verification',
} as const satisfies Record<CodeEmailLink, string>;

export const mailedCode = new AsyncLocalStorage<string>();

const turns = new Map<string, Promise<void>>();

interface MailProofIssuer {
    readonly $context: Promise<{ readonly internalAdapter: VerificationStore }>;
    readonly api: {
        createVerificationOTP(input: {
            body: {
                email: string;
                type: (typeof EMAIL_CODE_TYPE)[CodeEmailLink];
            };
        }): Promise<string>;
    };
}

type VerificationStore = Pick<
    AuthContext['internalAdapter'],
    | 'createVerificationValue'
    | 'deleteVerificationByIdentifier'
    | 'findVerificationValue'
>;

const signInRecordSchema = z
    .string()
    .transform((value): unknown => JSON.parse(value))
    .pipe(z.object({ email: z.string() }));

export async function isReplacedLink(
    store: VerificationStore,
    link: CodeEmailLink,
    token: string,
): Promise<boolean> {
    const email = await emailOfLink(store, link, token);
    if (email === null) return false;
    const newest = await store.findVerificationValue(newestLinkOf(link, email));
    return newest === null
        ? link === EmailLink.SignIn
        : newest.value !== fingerprintOf(token);
}

export function withMailProof(
    issuer: MailProofIssuer,
    link: CodeEmailLink,
    email: string,
    token: string,
    keep: (code: string) => Promise<boolean>,
): Promise<void> {
    return inTurn(newestLinkOf(link, email), async () => {
        const code = generateRandomString(EMAIL_CODE_LENGTH, '0-9');
        if (await keep(code)) {
            await retryOnPoolConnectionTimeout(() =>
                storeMailProof(issuer, link, email, token, code),
            );
        }
    });
}

async function inTurn(name: string, work: () => Promise<void>): Promise<void> {
    const before = turns.get(name) ?? Promise.resolve();
    const turn = before.then(work, work);
    turns.set(name, turn);
    try {
        await turn;
    } finally {
        if (turns.get(name) === turn) turns.delete(name);
    }
}

async function storeMailProof(
    { $context, api }: MailProofIssuer,
    link: CodeEmailLink,
    email: string,
    token: string,
    code: string,
): Promise<void> {
    const { internalAdapter: store } = await $context;
    const identifier = newestLinkOf(link, email);
    await store.deleteVerificationByIdentifier(identifier);
    await store.createVerificationValue({
        expiresAt: new Date(
            Date.now() + EMAIL_LINK_LIFETIME_SECONDS[link] * 1000,
        ),
        identifier,
        value: fingerprintOf(token),
    });
    await mailedCode.run(code, () =>
        api.createVerificationOTP({
            body: { email, type: EMAIL_CODE_TYPE[link] },
        }),
    );
}

export async function retireCodes(
    store: VerificationStore,
    email: string,
): Promise<void> {
    await Promise.all(
        Object.values(EMAIL_CODE_TYPE).map((type) =>
            store.deleteVerificationByIdentifier(
                `${type}-otp-${email.toLowerCase()}`,
            ),
        ),
    );
}

export async function retireSignInLinks(
    store: VerificationStore,
    email: string,
): Promise<void> {
    await store.deleteVerificationByIdentifier(
        newestLinkOf(EmailLink.SignIn, email),
    );
}

async function emailOfLink(
    store: VerificationStore,
    link: CodeEmailLink,
    token: string,
): Promise<null | string> {
    if (link === EmailLink.Verification) return signedLinkEmail(token);
    const record = await store.findVerificationValue(`magic-link:${token}`);
    return record && signInRecordSchema.parse(record.value).email;
}

function fingerprintOf(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}

function newestLinkOf(link: CodeEmailLink, email: string): string {
    return `newest-${link}-link-${email.toLowerCase()}`;
}
