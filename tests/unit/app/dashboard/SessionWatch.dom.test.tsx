import { act, type ReactNode, type Ref, Suspense } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DashboardUser } from '~/app/[locale]/(dashboard)/_components/DashboardUser';

import { SessionWatch } from '~/app/[locale]/(dashboard)/_components/SessionWatch';
import {
    NavigationBlockerProvider,
    useBlockNavigationWhile,
} from '~/components/NavigationBlocker';
import { ActionRefusal, answerOf } from '~/lib/auth/refusedLogin';
import { ROLE } from '~/lib/auth/roles';
import { Locale } from '~/lib/i18n/Locale';
import { routes } from '~/lib/site/routes';

import { withPageMessages } from '~tests/stubs/withMessages';

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock('~/lib/auth/client', () => ({ authClient: { getSession } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/link', () => ({
    default: ({
        children,
        href,
        ref,
        target,
    }: {
        children: ReactNode;
        href: string;
        ref?: Ref<HTMLAnchorElement>;
        target?: string;
    }) => (
        <a href={href} ref={ref} target={target}>
            {children}
        </a>
    ),
}));

const USER: DashboardUser = {
    email: 'ada@example.test',
    name: 'Ada Lovelace',
    role: ROLE.USER,
    shownSession: { refreshAt: null, userId: 'ada' },
};
const ADA = { data: { user: { id: 'ada' } }, error: null };
const GRACE = { data: { user: { id: 'grace' } }, error: null };
const NOBODY = { data: null, error: null };
const UNREACHABLE = { data: null, error: { status: 503 } };
const TYPED = 'Half a letter';

function dialog(): HTMLElement | null {
    return document.querySelector('[role="alertdialog"]');
}

function Editor({ isUnsaved }: { readonly isUnsaved: boolean }) {
    useBlockNavigationWhile(isUnsaved);
    return <textarea aria-label="Letter" defaultValue={TYPED} />;
}

function isCovered(): boolean {
    return document.body.style.visibility === 'hidden';
}

async function refuseSave(): Promise<void> {
    await expect(
        answerOf(Promise.resolve(ActionRefusal.LoginEnded)),
    ).rejects.toThrow('login');
}

function returnToWindow(): void {
    window.dispatchEvent(new Event('focus'));
}

async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
}

function textField(): HTMLTextAreaElement {
    const field = document.querySelector('textarea');
    if (field === null) throw new Error('no text field');
    return field;
}

describe('a dashboard page whose login ended', () => {
    let root: Root;
    const reload = vi.fn();
    const replace = vi.fn();

    async function comeBackAs(
        answer: object,
        happen: () => unknown = returnToWindow,
    ): Promise<void> {
        getSession.mockReset().mockResolvedValue(answer);
        await act(async () => {
            happen();
            await vi.waitFor(() => {
                expect(getSession).toHaveBeenCalledOnce();
            });
            await settle();
        });
        await act(settle);
    }

    async function draw(isUnsaved: boolean, locale = Locale.English) {
        const user = Promise.resolve(USER);
        await act(async () => {
            root.render(
                withPageMessages(
                    locale,
                    ['profile'],
                    <NavigationBlockerProvider>
                        <Suspense fallback={null}>
                            <SessionWatch user={user} />
                        </Suspense>
                        <Editor isUnsaved={isUnsaved} />
                    </NavigationBlockerProvider>,
                ),
            );
            await user;
        });
        textField().focus();
    }

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.spyOn(window.location, 'reload').mockImplementation(reload);
        vi.spyOn(window.location, 'replace').mockImplementation(replace);
        reload.mockReset();
        replace.mockReset();
        const container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        document.body.removeAttribute('style');
        localStorage.clear();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('covers unsaved text, keeps it and offers to log in again', async () => {
        await draw(true);
        await comeBackAs(NOBODY);
        expect(reload).not.toHaveBeenCalled();
        expect(isCovered()).toBe(true);
        expect(textField().value).toBe(TYPED);
        expect(dialog()?.classList.contains('visible')).toBe(true);
        expect(dialog()?.textContent).toContain('Your login has ended');
        const logIn = dialog()?.querySelector('a');
        expect(logIn?.getAttribute('href')).toBe(routes.auth.login);
        expect(logIn?.target).toBe('_blank');
        expect(document.activeElement).toBe(logIn);
    });

    it('gives the text and the focus back to the same person', async () => {
        await draw(true);
        await comeBackAs(NOBODY);
        await comeBackAs(ADA);
        expect(reload).not.toHaveBeenCalled();
        expect(isCovered()).toBe(false);
        expect(dialog()).toBeNull();
        expect(textField().value).toBe(TYPED);
        await vi.waitFor(() => {
            expect(document.activeElement).toBe(textField());
        });
    });

    it('covers and keeps the text when a save is refused', async () => {
        await draw(true);
        await comeBackAs(NOBODY, refuseSave);
        expect(reload).not.toHaveBeenCalled();
        expect(isCovered()).toBe(true);
        expect(dialog()?.textContent).toContain('Your login has ended');
        expect(textField().value).toBe(TYPED);
    });

    it('asks once, however many answers are refused', async () => {
        await draw(true);
        await comeBackAs(NOBODY, () =>
            Promise.all([refuseSave(), refuseSave()]),
        );
        await act(refuseSave);
        await act(settle);
        expect(getSession).toHaveBeenCalledOnce();
        expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(
            1,
        );
    });

    it('stays as it is when the login turns out to be fine', async () => {
        await draw(true);
        await comeBackAs(ADA, refuseSave);
        expect(isCovered()).toBe(false);
        expect(dialog()).toBeNull();
        expect(reload).not.toHaveBeenCalled();
    });

    it('leads to the login when a refused action had no typed text', async () => {
        await draw(false);
        await comeBackAs(NOBODY, refuseSave);
        expect(reload).toHaveBeenCalledOnce();
    });

    it('gives somebody else a fresh page', async () => {
        await draw(true);
        await comeBackAs(NOBODY);
        await comeBackAs(GRACE);
        expect(replace).toHaveBeenCalledExactlyOnceWith(
            window.location.pathname,
        );
        expect(isCovered()).toBe(true);
    });

    it('stays covered while the server cannot be reached', async () => {
        await draw(true);
        await comeBackAs(NOBODY);
        await comeBackAs(UNREACHABLE);
        expect(isCovered()).toBe(true);
        expect(dialog()).not.toBeNull();
        expect(reload).not.toHaveBeenCalled();
    });

    it('leaves on request without the text', async () => {
        await draw(true);
        await comeBackAs(NOBODY);
        act(() => dialog()?.querySelector('button')?.click());
        expect(reload).toHaveBeenCalledOnce();
        expect(isCovered()).toBe(true);
    });

    it('leaves at once when nothing is unsaved', async () => {
        await draw(false);
        await comeBackAs(NOBODY);
        expect(reload).toHaveBeenCalledOnce();
        expect(isCovered()).toBe(true);
        expect(dialog()).toBeNull();
    });

    it('says it in Dutch on a Dutch page', async () => {
        await draw(true, Locale.Dutch);
        await comeBackAs(NOBODY);
        expect(dialog()?.textContent).toContain('Je bent niet meer ingelogd');
        expect(dialog()?.querySelector('a')?.textContent).toBe(
            'Opnieuw inloggen',
        );
    });
});
