import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withMessages } from '~tests/stubs/withMessages';

import { LanguagePicker } from '~/app/[locale]/(app)/_components/LanguagePicker';
import {
    NavigationBlockerProvider,
    useBlockNavigationWhile,
} from '~/components/NavigationBlocker';
import { pageLeave } from '~/components/pageLeave';
import { Locale } from '~/lib/i18n/Locale';

import { stubLocationAssign } from './stubLocationAssign';

const navigation = vi.hoisted(() => ({ pathname: '/contact' }));

vi.mock('next/navigation', async (original) => ({
    ...(await original<object>()),
    usePathname: () => navigation.pathname,
    useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

const PAGE = '/contact?topic=tools#form';

describe('LanguagePicker', () => {
    let container: HTMLDivElement;
    let root: Root;

    function trigger(): HTMLButtonElement {
        const button = container.querySelector('button');
        if (button === null) throw new Error('no language button');
        return button;
    }

    function draw(locale: Locale, isUnsaved = false) {
        act(() => {
            root.render(
                withMessages(
                    locale,
                    <NavigationBlockerProvider>
                        <UnsavedText isUnsaved={isUnsaved} />
                        <LanguagePicker />
                    </NavigationBlockerProvider>,
                ),
            );
        });
    }

    async function open(locale: Locale, isUnsaved = false) {
        draw(locale, isUnsaved);
        await act(async () => {
            trigger().click();
            await vi.dynamicImportSettled();
        });
    }

    function pick(locale: Locale) {
        const option = document.querySelector<HTMLElement>(
            `[role="menuitemradio"][lang="${CSS.escape(locale)}"]`,
        );
        if (option === null) throw new Error(`no option ${locale}`);
        act(() => {
            option.click();
        });
    }

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        navigation.pathname = '/contact';
        window.history.replaceState(null, '', PAGE);
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => {
            root.unmount();
        });
        container.remove();
        window.history.replaceState(null, '', '/');
        pageLeave.set(false);
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it.each([
        [Locale.English, 'Language: English, EN'],
        [Locale.Dutch, 'Taal: Nederlands, NL'],
    ])('shows the current code %s and names it', async (locale, label) => {
        await open(locale);

        expect(trigger().textContent).toBe(locale);
        expect(trigger().getAttribute('aria-label')).toBe(label);
    });

    it('lists both languages in their own name and marks the current one', async () => {
        await open(Locale.Dutch);

        expect(
            options().map((option) => [
                option.lang,
                option.textContent,
                option.getAttribute('aria-checked'),
            ]),
        ).toEqual([
            ['en', 'English', 'false'],
            ['nl', 'Nederlands', 'true'],
        ]);
    });

    it('closes on another page and stays closed on the way back', async () => {
        await open(Locale.English);
        expect(options()).toHaveLength(2);
        navigation.pathname = '/';
        draw(Locale.English);
        expect(options()).toHaveLength(0);
        navigation.pathname = '/contact';
        draw(Locale.English);
        expect(options()).toHaveLength(0);
        await open(Locale.English);
        expect(options()).toHaveLength(2);
    });

    it('stays on the page when the current language is picked', async () => {
        const assign = stubLocationAssign();
        await open(Locale.English);
        pick(Locale.English);

        expect(assign).not.toHaveBeenCalled();
        expect(pageLeave.get()).toBe(false);
    });

    it('opens the same page, query and hash in the other language', async () => {
        const assign = stubLocationAssign();
        await open(Locale.English);
        expect(pageLeave.get()).toBe(false);
        pick(Locale.Dutch);
        expect(pageLeave.get()).toBe(true);

        expect(assign).toHaveBeenCalledExactlyOnceWith(
            '/nl/contact?topic=tools#form',
        );
    });

    it('asks first when the page has unsaved text', async () => {
        const assign = stubLocationAssign();
        await open(Locale.English, true);
        pick(Locale.Dutch);

        const dialog = document.querySelector('[role="alertdialog"]');
        expect(dialog?.textContent).toContain('Discard your changes?');
        expect(assign).not.toHaveBeenCalled();

        act(() => {
            [...(dialog?.querySelectorAll('button') ?? [])]
                .find(({ textContent }) => textContent === 'Discard')
                ?.click();
        });
        expect(assign).toHaveBeenCalledExactlyOnceWith(
            '/nl/contact?topic=tools#form',
        );
    });
});

function options(): HTMLElement[] {
    return [
        ...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
    ];
}

function UnsavedText({ isUnsaved }: { readonly isUnsaved: boolean }) {
    useBlockNavigationWhile(isUnsaved);
    return null;
}
