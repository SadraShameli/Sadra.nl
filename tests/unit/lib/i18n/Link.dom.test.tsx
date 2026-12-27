import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import type { ComponentProps } from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pageLeave } from '~/components/pageLeave';
import { Link } from '~/lib/i18n/Link';
import { routes } from '~/lib/site/routes';

vi.mock('next/link', async () => {
    const { default: Link } = await import('next/dist/client/app-dir/link');
    return { default: Link };
});

type Router = NonNullable<ComponentProps<typeof AppRouterContext>['value']>;

const ROUTER: Router = {
    back: vi.fn(),
    bfcacheId: 'page',
    forward: vi.fn(),
    prefetch: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
};

function stayHere(event: Event): void {
    event.preventDefault();
}

describe('a press on a link', () => {
    let container: HTMLDivElement;
    let root: Root;
    let release: () => void;
    const fades: boolean[] = [];

    function pressed(
        properties: Partial<ComponentProps<typeof Link>>,
        keys: MouseEventInit = {},
    ): readonly boolean[] {
        act(() => {
            root.render(
                <AppRouterContext value={ROUTER}>
                    <Link
                        href={routes.contact}
                        onNavigate={(event) => event.preventDefault()}
                        prefetch={false}
                        {...properties}
                    >
                        Go
                    </Link>
                </AppRouterContext>,
            );
        });
        act(() => {
            container.querySelector('a')?.dispatchEvent(
                new MouseEvent('click', {
                    bubbles: true,
                    cancelable: true,
                    ...keys,
                }),
            );
        });
        return fades;
    }

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        fades.length = 0;
        release = pageLeave.subscribe((isLeaving) => fades.push(isLeaving));
        container = document.createElement('div');
        document.body.append(container);
        document.body.addEventListener('click', stayHere);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        document.body.removeEventListener('click', stayHere);
        release();
        pageLeave.set(false);
        vi.unstubAllGlobals();
    });

    it('fades the page once, and takes it back when the link holds it', () => {
        expect(pressed({})).toEqual([true, false]);
    });

    it.each<[string, MouseEventInit]>([
        ['Command', { metaKey: true }],
        ['Control', { ctrlKey: true }],
        ['Shift', { shiftKey: true }],
        ['Alt', { altKey: true }],
    ])('leaves the page alone with %s held', (_name, keys) => {
        expect(pressed({}, keys)).toEqual([]);
    });

    it.each<[string, Partial<ComponentProps<typeof Link>>]>([
        ['opens a new tab', { target: '_blank' }],
        ['downloads a file', { download: true }],
        ['goes to another site', { href: 'https://example.com/x' }],
    ])('leaves the page alone when it %s', (_name, properties) => {
        expect(pressed(properties)).toEqual([]);
    });
});
