import { readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, it } from 'vitest';

import { MAIN_CONTENT_ID } from '~/app/[locale]/(app)/_components/mainContent';

const TRANSITIONS_CSS = readFileSync(
    path.join(process.cwd(), 'src', 'styles', 'transitions.css'),
    'utf8',
);
const FADING_RULE = /([^{}]+)\{[^{}]*\[data-leaving\] &/u;

it('fades the content and the footer of a page that is left, not its header', () => {
    const [, selectors = ''] = FADING_RULE.exec(TRANSITIONS_CSS) ?? [];
    expect(selectors.split(',').map((selector) => selector.trim())).toEqual([
        `#${MAIN_CONTENT_ID}`,
        '.app-shell__footer',
    ]);
});
