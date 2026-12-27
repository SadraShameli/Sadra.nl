import { act } from 'react';
import { prerender } from 'react-dom/static';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { MAIN_CONTENT_ID } from '~/app/[locale]/(app)/_components/mainContent';
import { Locale } from '~/lib/i18n/Locale';
import { routes } from '~/lib/site/routes';

import { withPageMessages } from '~tests/stubs/withMessages';

const visitor = vi.hoisted(() => ({ locale: 'en' }));

vi.mock('next-intl/server', async () => {
    const { textIn } = await import('~/lib/i18n/textIn');
    const { isLocale } = await import('~/lib/i18n/Locale');
    type Namespace = Parameters<typeof textIn>[1];
    const locale = () => {
        if (!isLocale(visitor.locale)) throw new TypeError('unknown locale');
        return visitor.locale;
    };
    return {
        getLocale: () => Promise.resolve(locale()),
        getTranslations: ({ namespace }: { namespace: Namespace }) =>
            Promise.resolve(textIn(locale(), namespace).t),
    };
});
vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));
vi.mock('next/navigation', () => ({
    usePathname: () => '/nowhere',
    useRouter: () => ({ push: vi.fn() }),
    useSelectedLayoutSegment: () => null,
}));
vi.mock('~/lib/i18n/requireKnownLocale', () => ({
    requireKnownLocale: () => Promise.resolve(),
}));
vi.mock('~/lib/auth/server', () => ({
    getServerSession: () => Promise.resolve(null),
    SESSION_UPDATE_INTERVAL_SECONDS: 60,
}));

const { default: AppLayout } = await import('~/app/[locale]/(app)/layout');
const { default: NotFound } = await import('~/app/[locale]/(app)/not-found');
const { default: UnknownAddress } = await import('~/app/[locale]/not-found');

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});

afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

it.each([
    {
        account: 'Account and settings',
        home: 'Go to the homepage',
        locale: Locale.English,
        title: 'Page not found',
    },
    {
        account: 'Account en instellingen',
        home: 'Naar de homepage',
        locale: Locale.Dutch,
        title: 'Pagina niet gevonden',
    },
])(
    'renders the whole 404 page with its site chrome in $locale',
    async ({ account, home, locale, title }) => {
        visitor.locale = locale;
        const onError = vi.fn<(error: unknown) => void>();
        const page = await AppLayout({
            children: await NotFound(),
            params: Promise.resolve({ locale }),
        });
        const { prelude } = await act(() =>
            prerender(withPageMessages(locale, [], page), { onError }),
        );
        document.body.innerHTML = await new Response(prelude).text();

        expect(onError.mock.calls).toEqual([]);
        expect(document.querySelector('h1')?.textContent).toBe(title);
        expect(
            document.querySelector(
                `button[aria-label="${CSS.escape(account)}"]`,
            ),
        ).not.toBeNull();
        expect(document.querySelector('footer')).not.toBeNull();
        expect(
            [...document.querySelectorAll('main a')].map((link) => [
                link.textContent,
                link.getAttribute('href'),
            ]),
        ).toEqual([[home, routes.home]]);
    },
);

it('names the content of an unknown address, so it fades after a press', async () => {
    visitor.locale = Locale.English;
    const page = await UnknownAddress();
    const { prelude } = await act(() =>
        prerender(withPageMessages(Locale.English, [], page)),
    );
    document.body.innerHTML = await new Response(prelude).text();
    expect(document.querySelector('main')?.id).toBe(MAIN_CONTENT_ID);
});
