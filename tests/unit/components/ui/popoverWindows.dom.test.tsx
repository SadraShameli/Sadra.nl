import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Command, CommandInput } from '~/components/ui/command';
import InfoPopover from '~/components/ui/info-popover';

const COMPONENTS = path.join(process.cwd(), 'src', 'components', 'ui');
const WINDOW_CLASS =
    /'(?=[^']*\boverflow-(?:hidden|y-auto)\b)[^']*\bbg-popover\b[^']*'/gu;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});

afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

it('holds the page still behind every window that can scroll', () => {
    const windows = globSync('*.tsx', { cwd: COMPONENTS }).flatMap((file) => {
        const source = readFileSync(path.join(COMPONENTS, file), 'utf8');
        return source
            .matchAll(WINDOW_CLASS)
            .map(([classes]) => ({ classes, file }))
            .toArray();
    });
    expect(windows.length).toBeGreaterThan(3);
    expect(
        windows
            .filter(({ classes }) => !classes.includes('overscroll-contain'))
            .map(({ file }) => file),
    ).toEqual([]);
});

it('holds the page still behind an info window, also a short one', () => {
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    act(() => root.render(<InfoPopover title="Fee">Short</InfoPopover>));
    act(() => container.querySelector('button')?.click());
    const classes = document.querySelector(
        '[data-slot="popover-content"]',
    )?.classList;
    expect([...(classes ?? [])]).toEqual(
        expect.arrayContaining(['overflow-y-auto', 'overscroll-contain']),
    );
    act(() => root.unmount());
});

it('rings the search row while its field has the focus', () => {
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    act(() =>
        root.render(
            <Command>
                <CommandInput />
            </Command>,
        ),
    );
    expect(
        container.querySelector('[data-slot="command-input-wrapper"]')
            ?.className,
    ).toContain('has-[[data-slot=command-input]:focus-visible]:outline-2');
    act(() => root.unmount());
});
