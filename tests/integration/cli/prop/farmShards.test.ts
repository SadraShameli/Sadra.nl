import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
    fixedWinRateTrades,
    tradeFileText,
} from '~/lib/prop-calculator/replay';

import { cellInput } from '~tests/unit/cli/prop/farmCellInput';

const ID_LENGTH = 400;
const FINISHED_FARMS = 3000;

function cellLines(ids: readonly string[]): string {
    return ids.map((id) => JSON.stringify(cellInput(id))).join('\n');
}

describe('farms over worker processes', () => {
    it('goes on after more finished farms than a command line can hold', () => {
        const folder = mkdtempSync(path.join(tmpdir(), 'prop-shards-'));
        const at = (name: string): string => path.join(folder, name);
        const run = () =>
            spawnSync(
                'bun',
                [
                    '--conditions',
                    'react-server',
                    path.resolve('src', 'cli', 'index.ts'),
                    'prop',
                    'bankroll',
                    'farm',
                    '--trades',
                    at('trades.csv'),
                    '--cells',
                    at('cells.jsonl'),
                    '--out',
                    at('out.jsonl'),
                    '--trades-from',
                    '2017-01-02',
                    '--trades-to',
                    '2017-06-30',
                    '--trials',
                    '2',
                ],
                { encoding: 'utf8' },
            );
        try {
            writeFileSync(
                at('trades.csv'),
                tradeFileText(
                    fixedWinRateTrades({
                        days: 100,
                        firstDay: 17_168,
                        rrRatio: 2,
                        seed: 1,
                        stopPoints: 20,
                        tradesPerDay: 1,
                        winrate: 0.45,
                    }),
                ),
            );
            writeFileSync(at('cells.jsonl'), cellLines(['first']));
            expect(run().stderr).toBe('');
            const finished = Array.from(
                { length: FINISHED_FARMS },
                (_, index) => String(index).padStart(ID_LENGTH, 'x'),
            );
            const [header = ''] = readFileSync(at('out.jsonl'), 'utf8').split(
                '\n',
                1,
            );
            writeFileSync(
                at('out.jsonl'),
                `${[header, ...finished.map((id) => JSON.stringify({ id }))].join('\n')}\n`,
            );
            writeFileSync(
                at('cells.jsonl'),
                cellLines([...finished, 'a', 'b']),
            );
            expect(run().status).toBe(0);
            const results = readFileSync(at('out.jsonl'), 'utf8')
                .trim()
                .split('\n')
                .slice(1 + FINISHED_FARMS)
                .map((line) => (JSON.parse(line) as { id: string }).id);
            expect(results.toSorted((a, b) => a.localeCompare(b))).toEqual([
                'a',
                'b',
            ]);
        } finally {
            rmSync(folder, { force: true, recursive: true });
        }
    }, 10_000);
});
