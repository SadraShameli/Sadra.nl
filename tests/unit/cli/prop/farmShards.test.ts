import { describe, expect, it } from 'vitest';

import { farmShards } from '~/cli/commands/prop/bankroll/farm/farmShards';
import { type FarmCell, farmCellSchema } from '~/lib/prop-calculator/farm';

import { cellInput } from './farmCellInput';

function cellOf(id: string, risk = 300, refusedShare = 0): FarmCell {
    return farmCellSchema.parse(cellInput(id, risk, refusedShare));
}

describe('farms over worker processes', () => {
    it('gives every farm to one worker and keeps farms with shared work together', () => {
        const cells = [100, 200, 300, 400].flatMap((risk) =>
            [0, 0.1, 0.25].map((refused) =>
                cellOf(`${risk}-${refused}`, risk, refused),
            ),
        );
        const shards = farmShards(cells, 4);
        expect(shards.map(({ length }) => length)).toEqual([3, 3, 3, 3]);
        for (const shard of shards) {
            const risks = shard.map(({ id }) => id.split('-', 1)[0]);
            expect(new Set(risks).size).toBe(1);
        }
    });

    it('splits one large group over the workers and starts no empty worker', () => {
        const cells = Array.from({ length: 10 }, (_, index) =>
            cellOf(String(index)),
        );
        expect(farmShards(cells, 4).map(({ length }) => length)).toEqual([
            3, 3, 3, 1,
        ]);
        expect(farmShards(cells.slice(0, 2), 4)).toHaveLength(2);
    });
});
