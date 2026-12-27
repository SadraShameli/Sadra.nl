import type { ArgsDef, CommandDef, Resolvable } from 'citty';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import { findFlagFault } from '~/cli/base/flag-fault';
import { main } from '~/cli/index';

vi.mock('~/environment', () => ({ environment: { NODE_ENV: 'test' } }));
vi.mock('~/server/api/root', () => ({ createCaller: vi.fn() }));

interface Leaf {
    readonly flags: ArgsDef;
    readonly words: readonly string[];
}

const COLD_IMPORT_TIMEOUT_MS = 10_000;
const leaves: Leaf[] = [];

function faultIn(line: string): Promise<null | string> {
    return findFlagFault(line.split(' '), main, 'cli');
}

async function leavesOf(
    { args, subCommands }: CommandDef,
    words: readonly string[] = [],
): Promise<Leaf[]> {
    if (subCommands === undefined) {
        const flags = args === undefined ? {} : await resolved(args);
        return [{ flags, words }];
    }
    const children = Object.entries(await resolved(subCommands));
    const nested = await Promise.all(
        children.map(async ([name, child]) =>
            leavesOf(await resolved(child), [...words, name]),
        ),
    );
    return nested.flat();
}

async function resolved<T>(value: Resolvable<T>): Promise<T> {
    return typeof value === 'function'
        ? (value as () => Promise<T> | T)()
        : value;
}

beforeAll(async () => {
    leaves.push(...(await leavesOf(main)));
}, COLD_IMPORT_TIMEOUT_MS);

describe('the commands of the site (N-78)', () => {
    it('keep their names', () => {
        expect(leaves.map(({ words }) => words.join(' '))).toEqual([
            'accounting audit-mutations',
            'accounting mutations add',
            'accounting mutations ledgers',
            'accounting mutations list',
            'accounting mutations show',
            'prop accounts add',
            'prop advise',
            'prop bankroll batch',
            'prop bankroll compare',
            'prop bankroll curve',
            'prop bankroll export',
            'prop bankroll farm',
            'prop bankroll levers',
            'prop bankroll project',
            'prop bankroll risk',
            'prop compare',
            'prop ladder',
            'prop live',
            'prop optimize dp',
            'prop optimize funded',
            'prop plans',
            'prop sim',
            'prop trades check',
            'prop trades follow',
            'prop trades make',
            'seed list',
            'seed run',
        ]);
    });

    it('take each flag of their own: below zero, twice, and with --no-', async () => {
        for (const { flags, words } of leaves) {
            for (const [name, { type }] of Object.entries(flags)) {
                if (type === 'positional') continue;
                const value = type === 'boolean' ? [] : ['-5'];
                const line = [
                    ...words,
                    `--${name}`,
                    ...value,
                    `--${name}=1`,
                    `--no-${name}`,
                ];
                await expect(
                    findFlagFault(line, main, 'cli'),
                    line.join(' '),
                ).resolves.toBeNull();
            }
        }
    });

    it('refuse a flag they do not have', async () => {
        for (const { words } of leaves) {
            const command = words.join(' ');
            await expect(
                faultIn(`${command} --totally-bogus-flag 7`),
            ).resolves.toContain(
                `Unknown flag --totally-bogus-flag for "cli ${command}". `,
            );
        }
    });

    it.each([
        ['prop sim --trals 100', 'Unknown flag --trals '],
        ['prop sim -trials 100', 'Unknown flag -t '],
        ['prop sim --stop_points 4', 'Unknown flag --stop_points '],
        ['prop sim --trials 5 --version', 'Unknown flag --version '],
        ['prop optimize dp --no-bogus', 'Unknown flag --no-bogus '],
        ['--bogus prop sim', 'after "cli <command>"'],
        ['prop --bogus', 'after "cli prop <command>"'],
        ['prop --bogus not-a-command', 'after "cli prop <command>"'],
        ['prop --firm topstep sim', 'after "cli prop <command>"'],
        ['prop optimize --bogus dp', 'after "cli prop optimize <command>"'],
        ['prop bankroll --bogus risk', 'after "cli prop bankroll <command>"'],
    ])('refuse %s', async (line, text) => {
        await expect(faultIn(line)).resolves.toContain(text);
    });

    it('do not repeat the value of an unknown flag', async () => {
        await expect(faultIn('prop sim --firn=topstep')).resolves.not.toContain(
            'topstep',
        );
    });

    it.each(['prop not-a-command --bogus', 'prop sim --bogus --help'])(
        'leave %s to the help',
        async (line) => {
            await expect(faultIn(line)).resolves.toBeNull();
        },
    );
});
