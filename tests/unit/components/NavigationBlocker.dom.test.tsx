import { act, type ReactNode, type Ref } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LinkProperties } from '~/lib/i18n/navigation';

import { IntentLink } from '~/components/IntentLink';
import {
    BlockableLink,
    NavigationBlockerMissingError,
    NavigationBlockerProvider,
    useBlockNavigationWhile,
} from '~/components/NavigationBlocker';
import { onDiscard } from '~/components/pageVisit';
import { coverPage, uncoverPage } from '~/lib/auth/pageCover';
import { routes } from '~/lib/site/routes';

import { lazyPartsLoaded } from '~tests/stubs/lazyParts';

interface Mounted {
    readonly container: HTMLDivElement;
    readonly root: Root;
}

interface NavigateEvent {
    defaultPrevented: boolean;
    preventDefault: () => void;
}

const navigation = vi.hoisted(() => {
    const events: NavigateEvent[] = [];
    return { events };
});

vi.mock('next/link', () => ({
    default: ({
        children,
        onNavigate,
        ref,
    }: {
        children: ReactNode;
        onNavigate?: (event: NavigateEvent) => void;
        ref?: Ref<HTMLButtonElement>;
    }) => (
        <button
            data-testid="leave-link"
            onClick={() => {
                const event: NavigateEvent = {
                    defaultPrevented: false,
                    preventDefault() {
                        event.defaultPrevented = true;
                    },
                };
                onNavigate?.(event);
                navigation.events.push(event);
            }}
            ref={ref}
            type="button"
        >
            {children}
        </button>
    ),
}));

const router = vi.hoisted(() => ({ push: vi.fn<(href: string) => void>() }));

vi.mock('next/navigation', () => ({ useRouter: () => router }));

const mounted: Mounted[] = [];

function answerDialog(label: string): void {
    const button = [...(leaveDialog()?.querySelectorAll('button') ?? [])].find(
        (candidate) => candidate.textContent === label,
    );
    act(() => {
        button?.click();
    });
}

function clickLeave(): NavigateEvent | undefined {
    act(() => {
        document
            .querySelector<HTMLButtonElement>('[data-testid="leave-link"]')
            ?.click();
    });
    return navigation.events.at(-1);
}

function Editor({ isUnsaved }: { readonly isUnsaved: boolean }) {
    useBlockNavigationWhile(isUnsaved);
    return (
        <BlockableLink href={routes.tradeChecklist.index}>Leave</BlockableLink>
    );
}

function HeldRow() {
    useBlockNavigationWhile(true);
    return <IntentLink href={routes.tradeChecklist.index}>Leave</IntentLink>;
}

function isUnloadPrevented(): boolean {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
}

function leaveDialog(): HTMLElement | null {
    return document.querySelector('[role="alertdialog"]');
}

function mount(): Root {
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    mounted.push({ container, root });
    return root;
}

async function renderInProvider(root: Root, node: ReactNode): Promise<void> {
    act(() => {
        root.render(
            <NavigationBlockerProvider>{node}</NavigationBlockerProvider>,
        );
    });
    await lazyPartsLoaded();
}

function SectionEditor({ href }: Pick<LinkProperties, 'href'>) {
    useBlockNavigationWhile(true);
    return <BlockableLink href={href}>Leave</BlockableLink>;
}

function traverse({ cancelable = true, type = 'traverse' } = {}) {
    const event = Object.assign(new Event('navigate', { cancelable }), {
        destination: { key: 'earlier-entry' },
        hashChange: false,
        navigationType: type,
    });
    act(() => {
        window.navigation.dispatchEvent(event);
    });
    return event;
}

describe('NavigationBlocker', () => {
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        navigation.events.length = 0;
        router.push.mockClear();
    });

    afterEach(() => {
        for (const { container, root } of mounted.splice(0)) {
            act(() => root.unmount());
            container.remove();
        }
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('the Back and Forward buttons', () => {
        const traverseTo = vi.fn(() => ({
            committed: Promise.resolve(),
            finished: Promise.resolve(),
        }));

        beforeEach(() => {
            traverseTo.mockClear();
            vi.stubGlobal(
                'navigation',
                Object.assign(new EventTarget(), { traverseTo }),
            );
        });

        it('stay on the page until leaving is confirmed, then go where they pointed', async () => {
            await renderInProvider(mount(), <Editor isUnsaved />);
            expect(traverse().defaultPrevented).toBe(true);
            answerDialog('Keep editing');
            expect(leaveDialog()).toBeNull();
            expect(traverseTo).not.toHaveBeenCalled();

            traverse();
            traverseTo.mockImplementationOnce(() => {
                expect(traverse().defaultPrevented).toBe(false);
                return {
                    committed: Promise.resolve(),
                    finished: Promise.resolve(),
                };
            });
            answerDialog('Discard');
            expect(traverseTo).toHaveBeenCalledExactlyOnceWith('earlier-entry');
        });

        it('are left alone without unsaved changes, and when the browser does not let a page hold them', async () => {
            const root = mount();
            await renderInProvider(root, <Editor isUnsaved={false} />);
            expect(traverse().defaultPrevented).toBe(false);
            await renderInProvider(root, <Editor isUnsaved />);
            traverse({ cancelable: false });
            expect(leaveDialog()).toBeNull();
            expect(traverse({ type: 'push' }).defaultPrevented).toBe(false);
        });

        it('leave with one answer when two parts of the page are unsaved', async () => {
            await renderInProvider(
                mount(),
                <>
                    <Editor isUnsaved />
                    <Editor isUnsaved />
                </>,
            );
            traverse();
            traverseTo.mockImplementationOnce(() => {
                expect(traverse().defaultPrevented).toBe(false);
                return {
                    committed: Promise.resolve(),
                    finished: Promise.resolve(),
                };
            });
            answerDialog('Discard');
            expect(traverseTo).toHaveBeenCalledOnce();
        });

        it('stay without a question while the page is covered', async () => {
            await renderInProvider(mount(), <Editor isUnsaved />);
            coverPage();
            expect(traverse().defaultPrevented).toBe(true);
            expect(leaveDialog()).toBeNull();
            uncoverPage();
        });

        it('change nothing in a browser without the Navigation API', async () => {
            Reflect.deleteProperty(globalThis, 'navigation');
            await renderInProvider(mount(), <Editor isUnsaved />);
            expect(isUnloadPrevented()).toBe(true);
        });
    });

    it('hands its element to a parent that needs it, like a tooltip', async () => {
        const received = vi.fn<(element: HTMLAnchorElement | null) => void>();
        await renderInProvider(
            mount(),
            <BlockableLink href={routes.home} ref={received}>
                Leave
            </BlockableLink>,
        );
        expect(received).toHaveBeenCalledWith(
            document.querySelector('[data-testid="leave-link"]'),
        );
    });

    it('lets a link navigate while the form is clean, without asking', async () => {
        await renderInProvider(mount(), <Editor isUnsaved={false} />);
        expect(clickLeave()?.defaultPrevented).toBe(false);
        expect(leaveDialog()).toBeNull();
        expect(isUnloadPrevented()).toBe(false);
    });

    it('cancels the navigation when the user declines to leave unsaved changes', async () => {
        await renderInProvider(mount(), <Editor isUnsaved />);
        expect(clickLeave()?.defaultPrevented).toBe(true);
        expect(leaveDialog()).not.toBeNull();
        answerDialog('Keep editing');
        expect(leaveDialog()).toBeNull();
        expect(router.push).not.toHaveBeenCalled();
    });

    it('asks before a link that loads ahead is followed too', async () => {
        await renderInProvider(mount(), <HeldRow />);
        expect(clickLeave()?.defaultPrevented).toBe(true);
        expect(leaveDialog()).not.toBeNull();
    });

    it('navigates when the user confirms leaving unsaved changes', async () => {
        await renderInProvider(mount(), <Editor isUnsaved />);
        const discarded = vi.fn<() => void>();
        const ignoreDiscards = onDiscard(discarded);
        expect(clickLeave()?.defaultPrevented).toBe(true);
        expect(discarded).not.toHaveBeenCalled();
        answerDialog('Discard');
        ignoreDiscards();
        expect(discarded).toHaveBeenCalledOnce();
        expect(router.push).toHaveBeenCalledExactlyOnceWith(
            routes.tradeChecklist.index,
        );
    });

    it('leaves for the section a link names, not only its page', async () => {
        await renderInProvider(
            mount(),
            <SectionEditor href={{ hash: 'about', pathname: routes.home }} />,
        );
        clickLeave();
        answerDialog('Discard');
        expect(router.push).toHaveBeenCalledExactlyOnceWith('/#about');
    });

    it('leaves for the choices a link names, in either form', async () => {
        const root = mount();
        for (const href of [
            { pathname: routes.contact, query: { from: 'menu', step: 2 } },
            { pathname: routes.contact, search: '?from=menu&step=2' },
        ]) {
            router.push.mockClear();
            await renderInProvider(root, <SectionEditor href={href} />);
            clickLeave();
            answerDialog('Discard');
            expect(router.push).toHaveBeenCalledExactlyOnceWith(
                '/contact?from=menu&step=2',
            );
        }
    });

    it('names the page without its language when a link only adds a section', async () => {
        window.history.replaceState(null, '', '/nl/contact?from=footer');
        await renderInProvider(
            mount(),
            <SectionEditor href={{ hash: 'form' }} />,
        );
        clickLeave();
        answerDialog('Discard');
        expect(router.push).toHaveBeenCalledExactlyOnceWith(
            '/contact?from=footer#form',
        );
        window.history.replaceState(null, '', '/');
    });

    it('still asks after the link itself is gone, as in a closing menu', async () => {
        const root = mount();
        await renderInProvider(root, <Editor isUnsaved />);
        clickLeave();
        await renderInProvider(root, null);
        expect(leaveDialog()).not.toBeNull();
        answerDialog('Discard');
        expect(router.push).toHaveBeenCalledExactlyOnceWith(
            routes.tradeChecklist.index,
        );
    });

    it('warns before unloading the page only while unsaved', async () => {
        const root = mount();
        await renderInProvider(root, <Editor isUnsaved />);
        expect(isUnloadPrevented()).toBe(true);
        await renderInProvider(root, <Editor isUnsaved={false} />);
        expect(isUnloadPrevented()).toBe(false);
    });

    it('keeps warning while one of two parts is still unsaved', async () => {
        const root = mount();
        const draw = (isFirstUnsaved: boolean) =>
            renderInProvider(
                root,
                <>
                    <Editor isUnsaved={isFirstUnsaved} />
                    <Editor isUnsaved />
                    <Editor isUnsaved={false} />
                </>,
            );
        await draw(true);
        await draw(false);
        expect(isUnloadPrevented()).toBe(true);
    });

    it('stops blocking once the editor unmounts', async () => {
        const root = mount();
        await renderInProvider(root, <Editor isUnsaved />);
        await renderInProvider(
            root,
            <BlockableLink href={routes.tradeChecklist.index}>
                Leave
            </BlockableLink>,
        );
        expect(clickLeave()?.defaultPrevented).toBe(false);
        expect(leaveDialog()).toBeNull();
        expect(isUnloadPrevented()).toBe(false);
    });

    it('fails loud outside its provider', () => {
        vi.spyOn(console, 'error').mockImplementation(vi.fn());
        const root = mount();
        expect(() => {
            act(() => {
                root.render(<Editor isUnsaved={false} />);
            });
        }).toThrow(NavigationBlockerMissingError);
    });
});
