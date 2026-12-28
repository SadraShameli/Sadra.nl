import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const SOURCE = path.join(process.cwd(), 'src');

function read(...parts: readonly string[]): string {
    return readFileSync(path.join(SOURCE, ...parts), 'utf8');
}

describe('styles that one change must not ask of every element', () => {
    it('hangs the dashboard rules on its mark and not on what the body holds', () => {
        expect(read('styles', 'dashboard.css')).not.toMatch(
            /body:has\(\.app-dashboard\)\s*\{/u,
        );
    });

    it('names the button of an alert instead of any child', () => {
        expect(read('components', 'ui', 'alert.tsx')).not.toMatch(
            /has-\[[^\]]*\]:\*:/u,
        );
    });
});
