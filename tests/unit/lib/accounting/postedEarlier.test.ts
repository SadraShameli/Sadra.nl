import { describe, expect, it } from 'vitest';

import { postedEarlier } from '~/lib/accounting/runs/postedEarlier';

const FEBRUARY = new Date('2026-02-01');
const MARCH = new Date('2026-03-01');

describe('postedEarlier', () => {
    it('gives the import and ledger that first posted a booking', () => {
        expect(
            postedEarlier([
                { importedAt: FEBRUARY, ledger: '4600', txnId: 'card-1' },
                { importedAt: MARCH, ledger: '4500', txnId: 'card-1' },
                { importedAt: MARCH, ledger: '4400', txnId: 'card-2' },
            ]),
        ).toEqual({
            'card-1': { importedAt: FEBRUARY, ledger: '4600' },
            'card-2': { importedAt: MARCH, ledger: '4400' },
        });
    });

    it('is empty when no earlier import posted a booking', () => {
        expect(postedEarlier([])).toEqual({});
    });
});
