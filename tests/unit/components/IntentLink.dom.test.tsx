import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { IntentLink } from '~/components/IntentLink';
import { routes } from '~/lib/site/routes';

vi.mock('~/components/NavigationBlocker', () => ({
    BlockableLink: ({
        children,
        prefetch,
        ...properties
    }: {
        children?: ReactNode;
        href: string;
        prefetch: 'auto' | boolean;
    }) => (
        <a data-ahead={prefetch} {...properties}>
            {children}
        </a>
    ),
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

it('loads the frame of its page ahead, and all of it once somebody reaches it', () => {
    act(() =>
        root.render(
            <IntentLink href={routes.lifting.history}>History</IntentLink>,
        ),
    );
    const link = container.querySelector('a');
    expect(link?.dataset.ahead).toBe('auto');
    act(() => link?.focus());
    expect(link?.dataset.ahead).toBe('true');
});
