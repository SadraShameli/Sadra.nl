import { and, eq } from 'drizzle-orm';

import type { Seed } from '~/cli/base/seed-group';
import type { BookingDirection } from '~/lib/accounting/core/types';

import { ui } from '~/cli/base/ui';
import { LedgerId } from '~/lib/accounting/core/ids';
import { CredentialKind } from '~/lib/accounting/credentials/registry';
import { VatCode } from '~/lib/accounting/providers/eboekhouden/enums';
import {
    accountingBankAccount,
    accountingCredential,
    accountingRule,
    db,
} from '~/server/db';

import { type SeedBankAccount, seedBankAccountsFor } from './bankAccounts';

interface LedgerReference {
    id: LedgerId;
    label: string;
}

const FUNDED: LedgerReference = {
    id: LedgerId('46580770'),
    label: '0001 Funded accounts',
};
const SOFTWARE: LedgerReference = {
    id: LedgerId('46581706'),
    label: '0002 Trading Software',
};
const HARDWARE: LedgerReference = {
    id: LedgerId('46724292'),
    label: '0003 Trading Hardware',
};
const PAYOUTS: LedgerReference = {
    id: LedgerId('48217305'),
    label: '0004 Payouts',
};
interface SeedCredential {
    id: string;
    label: string;
    userId: string;
}

interface SeedRule {
    direction: BookingDirection;
    display: string;
    ledger: LedgerReference;
    match: string;
    vatCode: VatCode;
}

const RULES: SeedRule[] = [
    {
        direction: 'OUT',
        display: 'Apex Trader Funding',
        ledger: FUNDED,
        match: 'apex',
        vatCode: VatCode.BuEuInk,
    },
    {
        direction: 'OUT',
        display: 'Tradeify',
        ledger: FUNDED,
        match: 'tradeify',
        vatCode: VatCode.BuEuInk,
    },
    {
        direction: 'OUT',
        display: 'Tradeify (Novaflame Ltd)',
        ledger: FUNDED,
        match: 'novaflame',
        vatCode: VatCode.BuEuInk,
    },
    {
        direction: 'OUT',
        display: 'TakeProfitTrader',
        ledger: FUNDED,
        match: 'takeprofittrader',
        vatCode: VatCode.BuEuInk,
    },
    {
        direction: 'OUT',
        display: 'Topstep',
        ledger: FUNDED,
        match: 'topstep',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'OUT',
        display: 'FundingTicks',
        ledger: FUNDED,
        match: 'fundingticks',
        vatCode: VatCode.BuEuInk,
    },
    {
        direction: 'OUT',
        display: 'My Funded Futures',
        ledger: FUNDED,
        match: 'My Funded Futures',
        vatCode: VatCode.BuEuInk,
    },
    {
        direction: 'OUT',
        display: 'My Funded Futures',
        ledger: FUNDED,
        match: 'MyFundedFutures',
        vatCode: VatCode.BuEuInk,
    },
    {
        direction: 'OUT',
        display: 'Alpha-Futures',
        ledger: FUNDED,
        match: 'Alpha-Futures',
        vatCode: VatCode.BuEuInk,
    },
    {
        direction: 'OUT',
        display: 'FTMO',
        ledger: FUNDED,
        match: 'FTMO',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'OUT',
        display: 'Claude',
        ledger: SOFTWARE,
        match: 'claude',
        vatCode: VatCode.BiEuInk,
    },
    {
        direction: 'OUT',
        display: 'Anthropic Ireland',
        ledger: SOFTWARE,
        match: 'anthropic',
        vatCode: VatCode.BiEuInk,
    },
    {
        direction: 'OUT',
        display: 'OpenAI',
        ledger: SOFTWARE,
        match: 'openai',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'OUT',
        display: 'STRATO',
        ledger: SOFTWARE,
        match: 'strato',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'OUT',
        display: 'Exception-Host',
        ledger: SOFTWARE,
        match: 'e-h-d-l',
        vatCode: VatCode.BiEuInk,
    },
    {
        direction: 'OUT',
        display: 'TradeZella',
        ledger: SOFTWARE,
        match: 'tradezella',
        vatCode: VatCode.BuEuInk,
    },
    {
        direction: 'OUT',
        display: 'SkillSource (e-Boekhouden)',
        ledger: SOFTWARE,
        match: 'skillsource',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'OUT',
        display: 'TradingView',
        ledger: SOFTWARE,
        match: 'tradingview',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'OUT',
        display: 'Wifimedia',
        ledger: HARDWARE,
        match: 'wifimedia',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'OUT',
        display: 'Amazon EU',
        ledger: HARDWARE,
        match: 'amazon',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'OUT',
        display: 'MediaMarkt Online',
        ledger: HARDWARE,
        match: 'mediamarktonline',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'OUT',
        display: 'AliExpress',
        ledger: HARDWARE,
        match: 'AliExpress',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'OUT',
        display: 'Coolblue',
        ledger: HARDWARE,
        match: 'coolblue',
        vatCode: VatCode.HoogInk21,
    },
    {
        direction: 'IN',
        display: 'Apex Trader Funding',
        ledger: PAYOUTS,
        match: 'apex',
        vatCode: VatCode.BuEuVerk,
    },
    {
        direction: 'IN',
        display: 'Tradeify',
        ledger: PAYOUTS,
        match: 'tradeify',
        vatCode: VatCode.BuEuVerk,
    },
    {
        direction: 'IN',
        display: 'My Funded Futures',
        ledger: PAYOUTS,
        match: 'myfunded',
        vatCode: VatCode.BuEuVerk,
    },
    {
        direction: 'IN',
        display: 'Rise Works',
        ledger: PAYOUTS,
        match: 'riseworks',
        vatCode: VatCode.BuEuVerk,
    },
    {
        direction: 'IN',
        display: 'TakeProfitTrader',
        ledger: PAYOUTS,
        match: 'takeprofittrader',
        vatCode: VatCode.BuEuVerk,
    },
    {
        direction: 'IN',
        display: 'Topstep',
        ledger: PAYOUTS,
        match: 'topstep',
        vatCode: VatCode.BuEuVerk,
    },
    {
        direction: 'IN',
        display: 'FundingTicks',
        ledger: PAYOUTS,
        match: 'fundingticks',
        vatCode: VatCode.BuEuVerk,
    },
];

export const accountingRulesSeed: Seed = {
    isForLive: true,
    name: 'accounting:rules',

    async run(): Promise<void> {
        const creds = await db
            .select({
                id: accountingCredential.id,
                label: accountingCredential.label,
                userId: accountingCredential.userId,
            })
            .from(accountingCredential)
            .where(eq(accountingCredential.kind, CredentialKind.EBoekhouden));
        for (const cred of creds) {
            const notAdded = await seedCredential(cred);
            if (notAdded.length === 0) continue;
            ui.heading(
                `Not added to "${cred.label}": deleted or changed there, or new here. Add on the site what you miss`,
            );
            for (const line of notAdded) ui.note(line);
        }
    },
};

function bankAccountKey({ currency }: Pick<SeedBankAccount, 'currency'>) {
    return `bank:${currency}`;
}

function ruleKey({ direction, match }: Pick<SeedRule, 'direction' | 'match'>) {
    return `rule:${direction}:${match}`;
}

async function seedCredential({
    id,
    label,
    userId,
}: SeedCredential): Promise<readonly string[]> {
    const accounts = seedBankAccountsFor(label);
    const isThisCredential = and(
        eq(accountingCredential.id, id),
        eq(accountingCredential.userId, userId),
    );
    return db.transaction(async (transaction) => {
        const [credential] = await transaction
            .select({ seededKeys: accountingCredential.seededKeys })
            .from(accountingCredential)
            .where(isThisCredential)
            .for('update');
        if (credential === undefined) return [];
        const storedAccounts = await transaction
            .select({ currency: accountingBankAccount.currency })
            .from(accountingBankAccount)
            .where(
                and(
                    eq(accountingBankAccount.credentialId, id),
                    eq(accountingBankAccount.userId, userId),
                ),
            );
        const storedRules = await transaction
            .select({
                direction: accountingRule.direction,
                match: accountingRule.match,
                sortOrder: accountingRule.sortOrder,
            })
            .from(accountingRule)
            .where(
                and(
                    eq(accountingRule.credentialId, id),
                    eq(accountingRule.userId, userId),
                ),
            );

        const given = credential.seededKeys ?? [];
        const known = new Set([
            ...given,
            ...storedAccounts.map(bankAccountKey),
            ...storedRules.map(ruleKey),
        ]);
        const newAccounts = accounts.filter(
            (account) => !known.has(bankAccountKey(account)),
        );
        const newRules = RULES.filter((rule) => !known.has(ruleKey(rule)));
        const isGivenUnknown =
            credential.seededKeys === null &&
            (storedRules.length > 0 || storedAccounts.length > 0);

        if (!isGivenUnknown && newAccounts.length > 0) {
            await transaction
                .insert(accountingBankAccount)
                .values(
                    newAccounts.map(({ currency, ledger }) => ({
                        credentialId: id,
                        currency,
                        ledgerId: ledger.id,
                        ledgerLabel: ledger.label,
                        userId,
                    })),
                )
                .onConflictDoNothing();
        }
        if (!isGivenUnknown && newRules.length > 0) {
            const firstPlace =
                Math.max(-1, ...storedRules.map(({ sortOrder }) => sortOrder)) +
                1;
            await transaction
                .insert(accountingRule)
                .values(
                    newRules.map((rule, index) => ({
                        credentialId: id,
                        direction: rule.direction,
                        display: rule.display,
                        ledgerId: rule.ledger.id,
                        ledgerLabel: rule.ledger.label,
                        match: rule.match,
                        sortOrder: firstPlace + index,
                        userId,
                        vatCode: rule.vatCode,
                    })),
                )
                .onConflictDoNothing();
        }
        await transaction
            .update(accountingCredential)
            .set({
                seededKeys: [
                    ...new Set([
                        ...given,
                        ...accounts.map(bankAccountKey),
                        ...RULES.map(ruleKey),
                    ]),
                ],
            })
            .where(isThisCredential);

        return isGivenUnknown
            ? [
                  ...newAccounts.map(
                      ({ currency, ledger }) =>
                          `bank account ${currency}: ${ledger.label}`,
                  ),
                  ...newRules.map(
                      ({ direction, display, ledger, match, vatCode }) =>
                          `rule ${direction} "${match}": ${display}, ${ledger.label}, ${vatCode}`,
                  ),
              ]
            : [];
    });
}
