import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LeavingPage } from '~/components/LeavingPage';
import {
    BlockableLink,
    NavigationBlockerProvider,
    useBlockNavigationWhile,
} from '~/components/NavigationBlocker';
import { pageLeave } from '~/components/pageLeave';
import { Link, type LinkProperties, useRouter } from '~/lib/i18n/navigation';
import { routes } from '~/lib/site/routes';

import { lazyPartsLoaded } from '~tests/stubs/lazyParts';

const nextRouter = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.unmock('~/lib/i18n/navigation');
vi.mock('next/navigation', () => ({
    redirect: vi.fn(),
    usePathname: () => '/contact',
    useRouter: () => nextRouter,
    useSearchParams: () => new URLSearchParams('from=footer'),
}));
vi.mock('next/link', () => ({
    default: ({
        children,
        onNavigate,
    }: {
        children: ReactNode;
        onNavigate?: (event: { preventDefault: () => void }) => void;
    }) => (
        <button
            onClick={() => onNavigate?.({ preventDefault: vi.fn() })}
            type="button"
        >
            {children}
        </button>
    ),
}));

const HERE = '/contact?from=footer';

function press(label: string): void {
    const button = [...document.querySelectorAll('button')].find(
        ({ textContent }) => textContent === label,
    );
    if (button === undefined) throw new Error(`no ${label}`);
    act(() => button.click());
}

function RouterButton({
    go,
}: {
    readonly go: (router: ReturnType<typeof useRouter>) => void;
}) {
    const router = useRouter();
    return (
        <button onClick={() => go(router)} type="button">
            Go
        </button>
    );
}

function UnsavedForm() {
    useBlockNavigationWhile(true);
    return <BlockableLink href={routes.home}>Go</BlockableLink>;
}

describe('the sign that a page is being left', () => {
    let container: HTMLDivElement;
    let root: Root;

    const isFaded = () =>
        document.documentElement.hasAttribute('data-leaving');

    function show(node: ReactNode): void {
        act(() => {
            root.render(
                <NavigationBlockerProvider>
                    {node}
                    <LeavingPage />
                </NavigationBlockerProvider>,
            );
        });
    }

    async function tell(target: EventTarget, event: Event): Promise<void> {
        await act(async () => {
            target.dispatchEvent(event);
            await Promise.resolve();
        });
    }

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        window.history.replaceState(null, '', HERE);
        nextRouter.push.mockClear();
        nextRouter.replace.mockClear();
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        pageLeave.set(false);
        window.history.replaceState(null, '', '/');
        vi.unstubAllGlobals();
    });

    it.each<[string, LinkProperties['href']]>([
        ['another page', routes.home],
        ['a section of another page', { hash: 'about', pathname: routes.home }],
        ['other results on the same page', '?from=menu'],
        ['other results as an object', { query: { from: 'menu' } }],
    ])('shows after a press on a plain link to %s', (_name, href) => {
        show(<Link href={href}>Go</Link>);
        expect(isFaded()).toBe(false);
        press('Go');
        expect(isFaded()).toBe(true);
    });

    it.each<[string, LinkProperties['href']]>([
        ['the same page', HERE],
        ['a section by its name', '#form'],
        ['a section as an object', { hash: 'form' }],
        [
            'the same results as an object',
            { pathname: routes.contact, query: { from: 'footer' } },
        ],
    ])('stays away after a press on a link to %s', (_name, href) => {
        show(<Link href={href}>Go</Link>);
        press('Go');
        expect(isFaded()).toBe(false);
    });

    it('stays away when the link itself holds the navigation', () => {
        show(
            <Link
                href={routes.home}
                onNavigate={(event) => event.preventDefault()}
            >
                Go
            </Link>,
        );
        press('Go');
        expect(isFaded()).toBe(false);
    });

    it('waits for the answer about unsaved changes', async () => {
        show(<UnsavedForm />);
        await lazyPartsLoaded();
        press('Go');
        expect(isFaded()).toBe(false);
        press('Keep editing');
        expect(isFaded()).toBe(false);
        press('Go');
        press('Discard');
        expect(nextRouter.push).toHaveBeenCalledOnce();
        expect(isFaded()).toBe(true);
    });

    it.each(['push', 'replace'] as const)(
        'shows when a button goes on with %s',
        (way) => {
            show(<RouterButton go={(router) => router[way](routes.home)} />);
            press('Go');
            expect(nextRouter[way]).toHaveBeenCalledOnce();
            expect(isFaded()).toBe(true);
        },
    );

    it('stays away when only the address is tidied in place', () => {
        show(
            <RouterButton
                go={(router) =>
                    router.replace(routes.contact, { scroll: false })
                }
            />,
        );
        press('Go');
        expect(nextRouter.replace).toHaveBeenCalledOnce();
        expect(isFaded()).toBe(false);
    });

    it('ends when the person goes back', async () => {
        show(<Link href={routes.home}>Go</Link>);
        press('Go');
        await tell(window, new Event('popstate'));
        expect(isFaded()).toBe(false);
    });

    it('ends when the browser shows the page again from its memory', async () => {
        show(<Link href={routes.home}>Go</Link>);
        press('Go');
        await tell(
            window,
            Object.assign(new Event('pageshow'), { persisted: true }),
        );
        expect(isFaded()).toBe(false);
    });

    it('ends when the answer leads to the page it came from', async () => {
        const navigation = new EventTarget();
        vi.stubGlobal('navigation', navigation);
        show(<Link href={routes.home}>Go</Link>);
        press('Go');
        await tell(navigation, new Event('currententrychange'));
        expect(isFaded()).toBe(false);
    });
});
