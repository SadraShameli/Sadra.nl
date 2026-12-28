import { defineCommand } from 'citty';
import { and, eq } from 'drizzle-orm';

import { startSpinner } from '~/cli/base/spinner';
import { ui } from '~/cli/base/ui';
import { EboekhoudenCredentialResolver } from '~/cli/commands/accounting/EboekhoudenCredentialResolver';
import {
    mapWithConcurrency,
    paginate,
} from '~/lib/accounting/core/concurrency';
import { LedgerId } from '~/lib/accounting/core/ids';
import {
    LedgersResource,
    MutationsResource,
} from '~/lib/accounting/providers/eboekhouden/resources';
import type { LedgerResponse } from '~/lib/accounting/providers/eboekhouden/schemas';
import { loadRuleSet } from '~/lib/accounting/rules/load';
import { allInOrder } from '~/lib/allInOrder';
import { accountingBankAccount, db, endDb } from '~/server/db';

import { auditMutations, buildVendorBreakdown } from './audit';
import { printBreakdown, printReport } from './report';

const command = defineCommand({
    args: {
        concurrency: {
            default: '6',
            description: 'Concurrent detail requests sent to eBoekhouden',
            type: 'string',
        },
        credential: {
            description:
                'Credential id or label to audit (required if more than one eBoekhouden credential exists)',
            type: 'string',
        },
        limit: {
            description:
                'Only audit the first N mutations (useful for a quick check)',
            type: 'string',
        },
        verbose: {
            default: false,
            description:
                'Print every vendor/rule group with its full code breakdown, not just conflicts',
            type: 'boolean',
        },
    },
    meta: {
        description:
            'Fetch every eBoekhouden mutation and audit VAT/ledger codes for correctness and cross-vendor conflicts',
        name: 'audit-mutations',
    },
    async run(context) {
        const credentialArgument = context.args.credential;
        const concurrency = Number(context.args.concurrency) || 6;
        const limit = context.args.limit
            ? Number(context.args.limit)
            : undefined;
        const isVerbose = context.args.verbose;

        try {
            const credentialRow =
                await EboekhoudenCredentialResolver.resolveRow(
                    credentialArgument,
                );
            if (!credentialRow) {
                process.exitCode = 1;
                return;
            }

            ui.heading(
                `Auditing eBoekhouden mutations for credential "${credentialRow.label}"`,
            );

            const client =
                await EboekhoudenCredentialResolver.openClient(credentialRow);

            try {
                const ledgersApi = new LedgersResource(client);
                const mutationsApi = new MutationsResource(client);

                const listSpinner = startSpinner(
                    'Fetching ledgers and listing mutations',
                );
                const [ledgers, bankAccounts, ruleSet, listed] =
                    await allInOrder([
                        paginate(
                            (offset) => ledgersApi.list({ limit: 500, offset }),
                            500,
                        ),
                        db
                            .select()
                            .from(accountingBankAccount)
                            .where(
                                and(
                                    eq(
                                        accountingBankAccount.credentialId,
                                        credentialRow.id,
                                    ),
                                    eq(
                                        accountingBankAccount.userId,
                                        credentialRow.userId,
                                    ),
                                ),
                            ),
                        loadRuleSet(credentialRow.id, credentialRow.userId),
                        paginate(
                            (offset) =>
                                mutationsApi.list({ limit: 2000, offset }),
                            2000,
                        ),
                    ]);
                const summaries = limit ? listed.slice(0, limit) : listed;
                listSpinner.succeed(
                    `${ledgers.length} ledger(s) fetched, ${summaries.length} mutation(s) found`,
                );
                const ledgerById = new Map<LedgerId, LedgerResponse>(
                    ledgers.map((l) => [l.id, l]),
                );

                const bankLedgerIds = new Set(
                    bankAccounts.map((b) =>
                        LedgerId(String(Number(b.ledgerId))),
                    ),
                );

                let completed = 0;
                const detailSpinner = startSpinner(
                    `Fetching mutation detail (0/${summaries.length})`,
                );
                const details = await mapWithConcurrency(
                    summaries,
                    concurrency,
                    async (summary) => {
                        try {
                            const detail = await mutationsApi.get(summary.id);
                            completed += 1;
                            detailSpinner.text = `Fetching mutation detail (${completed}/${summaries.length})`;
                            return detail;
                        } catch (error) {
                            completed += 1;
                            detailSpinner.text = `Fetching mutation detail (${completed}/${summaries.length})`;
                            ui.warn(
                                `Could not fetch mutation ${summary.id}: ${
                                    error instanceof Error
                                        ? error.message
                                        : String(error)
                                }`,
                            );
                            return null;
                        }
                    },
                );
                detailSpinner.succeed(
                    `${summaries.length} mutation detail(s) fetched`,
                );

                const mutations = details.filter((m) => m !== null);

                const report = auditMutations({
                    bankLedgerIds,
                    ledgerById,
                    mutations,
                    ruleSet,
                });

                printReport(report);

                if (isVerbose) {
                    printBreakdown(
                        buildVendorBreakdown(mutations, ledgerById, ruleSet),
                    );
                }

                if (report.issues.length > 0) process.exitCode = 1;
            } finally {
                try {
                    await client.closeSession();
                } catch {}
            }
        } finally {
            await endDb();
        }
    },
});

export default command;
