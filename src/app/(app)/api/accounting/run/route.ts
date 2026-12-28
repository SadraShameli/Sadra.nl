import { and, eq, inArray } from 'drizzle-orm';
import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { currencyCodeSchema } from '~/lib/accounting/core/currency';
import {
    ExplainedError,
    explanationOf,
} from '~/lib/accounting/core/ExplainedError';
import type { RuleSet } from '~/lib/accounting/core/rules/rule-set';
import { tellFailure } from '~/lib/accounting/core/tellFailure';
import type { BankAccount } from '~/lib/accounting/core/types';
import {
    CredentialRegistry,
    CredentialRole,
} from '~/lib/accounting/credentials/index';
import { loadRuleSet } from '~/lib/accounting/rules/load';
import { runPlan } from '~/lib/accounting/runner';
import type {
    DecryptedCredential,
    FileCredential,
    FileInput,
    UnavailableSource,
} from '~/lib/accounting/runner-types';
import { asSseResponse } from '~/lib/accounting/sse';
import { allInOrder } from '~/lib/allInOrder';
import { isRoot } from '~/lib/auth/roles';
import { getServerSession } from '~/lib/auth/server';
import { openSecret } from '~/lib/crypto/secrets';
import { errorText, errorTextList } from '~/lib/i18n/ErrorText';
import { isWithinRateLimit } from '~/lib/observability/rate-limit';
import { runPlanRequestSchema } from '~/lib/schemas/accounting';
import { accountingBankAccount, accountingCredential, db } from '~/server/db';

type Source = Pick<
    typeof accountingCredential.$inferSelect,
    'ciphertext' | 'id' | 'kind' | 'meta'
>;

export async function POST(request: NextRequest) {
    const session = await getServerSession();
    if (!session?.user.id || !isRoot(session.user.role)) {
        return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
    const userId = session.user.id;
    const isOk = await isWithinRateLimit({
        bucket: 'accounting:run',
        key: userId,
        max: 20,
        windowMs: 60 * 60 * 1000,
    });
    if (!isOk) {
        return NextResponse.json(
            { error: 'too_many_requests' },
            { status: 429 },
        );
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
    }
    const parsed = runPlanRequestSchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json(
            {
                details: z.treeifyError(parsed.error),
                error: 'invalid_payload',
            },
            { status: 400 },
        );
    }
    const input = parsed.data;

    const unavailableSources: UnavailableSource[] = [];
    const reportUnavailable = (credentialId: string, error: unknown) => {
        tellFailure(error, 'run.loadCredential', { credentialId });
        unavailableSources.push({
            credentialId,
            message: explanationOf(error),
        });
    };

    const sourceIds = [
        ...input.apiCredentialIds,
        ...input.files.map(({ credentialId }) => credentialId),
    ];
    const [sources, { bankAccounts, ruleSet }] = await allInOrder([
        loadSources(sourceIds, userId),
        loadRoutingConfig(input.accountingCredentialId, userId),
    ]);

    const opened = await Promise.allSettled(
        input.apiCredentialIds.map((credentialId) =>
            apiCredentialOf(sources.get(credentialId)),
        ),
    );
    const apiCredentials: DecryptedCredential[] = [];
    for (const [index, credentialId] of input.apiCredentialIds.entries()) {
        const outcome = opened[index];
        if (outcome?.status === 'fulfilled') apiCredentials.push(outcome.value);
        else reportUnavailable(credentialId, outcome?.reason);
    }

    const fileInputs: FileInput[] = [];
    for (const { content, credentialId, payer } of input.files) {
        try {
            const credential = fileCredentialOf(sources.get(credentialId));
            fileInputs.push({ content, credential, payer });
        } catch (error) {
            reportUnavailable(credentialId, error);
        }
    }

    const stream = runPlan({
        accountingCredentialId: input.accountingCredentialId,
        apiCredentials,
        bankAccounts,
        fileInputs,
        ruleSet,
        sourceIds,
        startDate: input.startDate,
        unavailableSources,
        userId,
    });

    return asSseResponse(stream);
}

async function apiCredentialOf(
    source: Source | undefined,
): Promise<DecryptedCredential> {
    if (source === undefined) {
        throw new ExplainedError(errorText('accounting.runLog.apiSourceGone'));
    }
    const { ciphertext, id, kind, meta } = source;
    const descriptor = CredentialRegistry.instance.get(kind);
    if (descriptor?.role !== CredentialRole.Transactions) {
        throw new ExplainedError(
            errorText('accounting.runLog.apiSourceMissing', {
                credentialKind: kind,
            }),
        );
    }
    const secret = await openStoredKey(ciphertext, descriptor.label);
    return { id, kind, meta, secret };
}

function fileCredentialOf(source: Source | undefined): FileCredential {
    if (source === undefined) {
        throw new ExplainedError(errorText('accounting.runLog.fileSourceGone'));
    }
    const { id, kind } = source;
    const descriptor = CredentialRegistry.instance.get(kind);
    if (descriptor?.role !== CredentialRole.Transactions) {
        throw new ExplainedError(
            errorText('accounting.runLog.fileSourceMissing', {
                credentialKind: kind,
            }),
        );
    }
    return { id, kind };
}

async function loadSources(
    ids: readonly string[],
    userId: string,
): Promise<ReadonlyMap<string, Source>> {
    const rows = await db
        .select({
            ciphertext: accountingCredential.ciphertext,
            id: accountingCredential.id,
            kind: accountingCredential.kind,
            meta: accountingCredential.meta,
        })
        .from(accountingCredential)
        .where(
            and(
                inArray(accountingCredential.id, [...ids]),
                eq(accountingCredential.userId, userId),
            ),
        );
    return new Map(rows.map((row) => [row.id, row]));
}

async function loadRoutingConfig(
    credentialId: string | undefined,
    userId: string,
): Promise<{ bankAccounts: BankAccount[]; ruleSet: RuleSet }> {
    if (!credentialId)
        return {
            bankAccounts: [],
            ruleSet: await loadRuleSet(undefined, userId),
        };
    const bankAccountFilter = and(
        eq(accountingBankAccount.credentialId, credentialId),
        eq(accountingBankAccount.userId, userId),
    );
    const [ruleSet, bankRows] = await Promise.all([
        loadRuleSet(credentialId, userId),
        db
            .select({
                currency: accountingBankAccount.currency,
                ledger: {
                    id: accountingBankAccount.ledgerId,
                    label: accountingBankAccount.ledgerLabel,
                },
            })
            .from(accountingBankAccount)
            .where(bankAccountFilter),
    ]);
    return {
        bankAccounts: bankRows.map(({ currency, ledger }) => ({
            currency: currencyCodeSchema.parse(currency),
            ledger,
        })),
        ruleSet,
    };
}

async function openStoredKey(
    ciphertext: null | string,
    label: string,
): Promise<string> {
    const failed = (reason: string, cause?: unknown) =>
        new ExplainedError(
            errorText('accounting.runLog.apiFetchFailed', {
                label,
                reason: errorTextList([reason], ''),
            }),
            { cause },
        );
    if (ciphertext === null) {
        throw failed(
            errorText('accounting.credentialWithoutSecret', { kind: label }),
        );
    }
    try {
        return await openSecret(ciphertext);
    } catch (error) {
        throw failed(errorText('accounting.keyUnreadable'), error);
    }
}
