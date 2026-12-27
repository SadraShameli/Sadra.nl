import type { ArgDef, ArgsDef, CommandDef, Resolvable } from 'citty';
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

function exampleOf(name: string, def: ArgDef): string[] {
    switch (def.type) {
        case 'boolean': {
            return [`--${name}`, `--no-${name}`];
        }
        case 'enum': {
            return (def.options ?? []).flatMap((option) => [
                `--${name}`,
                option,
            ]);
        }
        case 'positional': {
            return ['word'];
        }
        case 'string':
        case undefined: {
            break;
        }
    }
    return [`--${name}`, '-5', `--${name}=1`];
}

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
            'email list',
            'email remove',
            'email retry',
            'email show',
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

    it('take each flag of their own: every choice, below zero, twice, and a switch with --no-', async () => {
        for (const { flags, words } of leaves) {
            const given = Object.entries(flags).flatMap(([name, def]) =>
                exampleOf(name, def),
            );
            await expect(
                findFlagFault([...words, ...given], main, 'cli'),
                words.join(' '),
            ).resolves.toBeNull();
        }
    });

    it('take no more loose words than they have places', async () => {
        const open: string[] = [];
        for (const { words } of leaves) {
            const line = [...words, 'one', 'two'];
            const fault = await findFlagFault(line, main, 'cli');
            if (fault === null) open.push(words.join(' '));
        }
        expect(open).toEqual(['seed run']);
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
        ['prop sim --trals 100', 'Did you mean --trials?'],
        ['prop sim -trials 100', 'Unknown flag -t '],
        ['prop sim --stop_points 4', 'Did you mean --stop-points?'],
        ['prop sim --trials 5 --version', 'Unknown flag --version '],
        ['prop sim --version', 'Unknown flag --version '],
        ['seed run -v', 'Unknown flag -v '],
        ['seed run --remote', 'Unknown flag --remote '],
        ['prop sim --trials', '--trials needs a value.'],
        ['prop sim --no-trials', '--no-trials needs a value.'],
        ['prop sim --stop-points 10 20', 'takes no loose words'],
        ['prop advise --json=false', '--json is a switch'],
        ['prop sim --instrument XX', '--instrument takes one of these: '],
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
