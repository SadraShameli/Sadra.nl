import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE = path.join(process.cwd(), 'src');
const OWN_RULES = ['components/ui/', 'lib/email/'];
const START = String.raw`(?<![\w-])(?:[\w\[\]&=:>*-]+:)*`;
const END = String.raw`(?![\w-])`;

const RULES = [
    {
        advice: 'Use a type-* utility or text-xs, text-sm, text-base',
        example: 'md:text-[13px]',
        pattern: String.raw`text-\[\d+(?:\.\d+)?(?:px|rem|em)\]`,
    },
    {
        advice: 'sm is 375px here: split columns from md or lg',
        end: '',
        example: 'sm:grid-cols-2',
        pattern: String.raw`sm:(?:[\w\[\]&=:>*-]+:)*grid-cols-[\w\[]`,
    },
    {
        advice: 'Show work in progress with Spinner',
        example: 'animate-spin',
        pattern: 'animate-spin',
    },
    {
        advice: 'Say a state with words, a sign or an icon, not with a colour',
        example: 'hover:text-destructive/80',
        pattern: String.raw`(?:text|bg|border|ring|outline|fill|stroke|from|via|to|decoration|divide|shadow|accent|caret)-(?:success|warning|destructive|danger)(?:-foreground)?`,
    },
].map(({ end = END, pattern, ...rule }) => ({
    ...rule,
    pattern: new RegExp(`${START}${pattern}${end}`, 'u'),
}));

const files = globSync('**/*.{ts,tsx}', { cwd: SOURCE })
    .map((file) => file.split(path.sep).join('/'))
    .filter((file) => !OWN_RULES.some((folder) => file.startsWith(folder)));

describe('class names', () => {
    it.each(RULES)('$advice', ({ example, pattern }) => {
        expect(example).toMatch(pattern);
        expect(files.length).toBeGreaterThan(500);
        const offenders = files.flatMap((file) =>
            readFileSync(path.join(SOURCE, file), 'utf8')
                .split('\n')
                .flatMap((line, index) =>
                    pattern.test(line) ? [`${file}:${index + 1}`] : [],
                ),
        );
        expect(offenders).toEqual([]);
    });
});
