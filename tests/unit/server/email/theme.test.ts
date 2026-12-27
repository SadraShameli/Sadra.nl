import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { theme } from '~/server/email/theme';

const THEMES = {
    day: /:root \{([\s\S]*?)\n {4}\}/u,
    night: /\.dark \{([\s\S]*?)\n {8}\}/u,
} as const;

const css = await readFile('src/styles/tokens.css', 'utf8');

function colorOf(look: keyof typeof THEMES, token: string): string {
    const [, block = ''] = THEMES[look].exec(css) ?? [];
    const [, value = 'missing'] =
        new RegExp(`--${token}:\\s*([^;]+);`, 'u').exec(block) ?? [];
    return value;
}

describe('the colours of the mail', () => {
    it('are those of the site, by day and by night', () => {
        expect(theme.colors).toEqual(
            Object.fromEntries(
                Object.keys(theme.colors).map((name) => [
                    name,
                    {
                        day: colorOf('day', name),
                        night: colorOf('night', name),
                    },
                ]),
            ),
        );
    });
});
