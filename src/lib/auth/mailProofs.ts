import type { AuthContext } from 'better-auth';

import { createHash } from 'node:crypto';
import { z } from 'zod';

import { signedLinkEmail } from '~/lib/auth/emailChangeToken';
import { EMAIL_LINK_LIFETIME_SECONDS, EmailLink } from '~/lib/auth/EmailLink';

export type CodeEmailLink = EmailLink.SignIn | EmailLink.Verification;

const EMAIL_CODE_TYPE = {
    [EmailLink.SignIn]: 'sign-in',
    [EmailLink.Verification]: 'email-verification',
} as const satisfies Record<CodeEmailLink, string>;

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

export async function withMailProof(
    issuer: MailProofIssuer,
    link: CodeEmailLink,
    email: string,
    token: string,
    keep: (code: string) => Promise<boolean>,
): Promise<void> {
    const { internalAdapter: store } = await issuer.$context;
    const newest = newestLinkOf(link, email);
    const previous = await Promise.all(
        [newest, codeOf(link, email)].map(async (identifier) => ({
            identifier,
            row: await store.findVerificationValue(identifier),
        })),
    );
    let isKept = false;
    try {
        isKept = await keep(await issueMailProof(issuer, link, email, token));
    } finally {
        const current = await store.findVerificationValue(newest);
        const isOurs =
            current === null || current.value === fingerprintOf(token);
        if (!isKept && isOurs) await restoreProofs(store, previous);
    }
}

async function issueMailProof(
    { $context, api }: MailProofIssuer,
    link: CodeEmailLink,
    email: string,
    token: string,
): Promise<string> {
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
    return api.createVerificationOTP({
        body: { email, type: EMAIL_CODE_TYPE[link] },
    });
}

export async function retireCodes(
    store: VerificationStore,
    email: string,
): Promise<void> {
    for (const link of [EmailLink.SignIn, EmailLink.Verification] as const) {
        await store.deleteVerificationByIdentifier(codeOf(link, email));
    }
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

function codeOf(link: CodeEmailLink, email: string): string {
    return `${EMAIL_CODE_TYPE[link]}-otp-${email.toLowerCase()}`;
}

function fingerprintOf(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}

async function restoreProofs(
    store: VerificationStore,
    previous: readonly {
        readonly identifier: string;
        readonly row: Awaited<
            ReturnType<VerificationStore['findVerificationValue']>
        >;
    }[],
): Promise<void> {
    for (const { identifier, row } of previous) {
        await store.deleteVerificationByIdentifier(identifier);
        if (row === null) continue;
        await store.createVerificationValue({
            expiresAt: row.expiresAt,
            identifier,
            value: row.value,
        });
    }
}

function newestLinkOf(link: CodeEmailLink, email: string): string {
    return `newest-${link}-link-${email.toLowerCase()}`;
}
