import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { LOCALES } from '~/lib/i18n/Locale';
import { messagesIn } from '~/lib/i18n/messages';

const FONT_FACE = /@font-face \{[^}]*\}/gu;
const HEXADECIMAL = 16;
const PRELOADED_FILES = ['latin-normal.woff2', 'latin-italic.woff2'];
const RANGE = /U\+(?<first>[0-9A-F]+)(?:-(?<last>[0-9A-F]+))?/gu;

const FONTS_CSS = readFileSync(
    path.join(process.cwd(), 'src', 'styles', 'fonts.css'),
    'utf8',
);

function charactersOutside(file: string, text: string): readonly string[] {
    const ranges = rangesOf(file);
    return [...new Set(text)].filter((character) => {
        const code = character.codePointAt(0) ?? 0;
        return !ranges.some(({ first, last }) => code >= first && code <= last);
    });
}

function rangesOf(file: string): readonly { first: number; last: number }[] {
    const face = [...FONTS_CSS.matchAll(FONT_FACE)].find(([rule]) =>
        rule.includes(`/${file}`),
    );
    return [...(face?.[0] ?? '').matchAll(RANGE)].map(({ groups }) => {
        const first = Number.parseInt(groups?.first ?? '', HEXADECIMAL);
        return {
            first,
            last: Number.parseInt(
                groups?.last ?? groups?.first ?? '',
                HEXADECIMAL,
            ),
        };
    });
}

function textIn(messages: unknown): string {
    if (typeof messages === 'string') return messages;
    return typeof messages === 'object' && messages !== null
        ? Object.values(messages).map(textIn).join('')
        : '';
}

describe('serif files', () => {
    it.each(PRELOADED_FILES)(
        'the preloaded %s holds every character of the public texts',
        (file) => {
            for (const locale of LOCALES) {
                const { auth, site } = messagesIn(locale);
                expect(charactersOutside(file, textIn([auth, site]))).toEqual(
                    [],
                );
            }
        },
    );
});
