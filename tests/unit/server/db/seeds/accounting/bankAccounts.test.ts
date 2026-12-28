import { describe, expect, it } from 'vitest';

import { seedBankAccountsFor } from '~/server/db/seeds/accounting/bankAccounts';

const BUSINESS = {
    EUR: '0005 Wise Business - EUR',
    USD: '0006 Wise Business - USD',
};

function ledgerLabels(label: string): Record<string, string> {
    return Object.fromEntries(
        seedBankAccountsFor(label).map(({ currency, ledger }) => [
            currency,
            ledger.label,
        ]),
    );
}

describe('seedBankAccountsFor', () => {
    it('gives every other credential the business EUR and USD Wise accounts', () => {
        expect(ledgerLabels('Main')).toEqual(BUSINESS);
    });

    it('books the personal Wise credential on the personal Wise ledger in both currencies', () => {
        expect(ledgerLabels('Main - Wise Personal')).toEqual({
            EUR: '0007 Wise',
            USD: '0007 Wise',
        });
    });

    it('books Rise USD on the crypto wallet ledger and leaves EUR alone', () => {
        expect(ledgerLabels('Main - Rise')).toEqual({
            USD: '0008 Crypto wallet - Coinbase',
        });
    });

    it('knows no label that only looks similar', () => {
        expect(ledgerLabels('main - rise')).toEqual(BUSINESS);
        expect(ledgerLabels('Main - Rise ')).toEqual(BUSINESS);
    });
});
