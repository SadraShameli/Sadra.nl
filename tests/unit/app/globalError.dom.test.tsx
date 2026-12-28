import { prerender } from 'react-dom/static';
import { expect, it, vi } from 'vitest';

import GlobalError from '~/app/global-error';
import { routes } from '~/lib/site/routes';

vi.mock('~/fonts', () => ({
    geist: { variable: 'sans' },
    geistMono: { variable: 'mono' },
}));

const BROKEN_ON_SERVER = Object.assign(new Error('down'), { digest: '4521' });

it('renders the last error page without any provider around it', async () => {
    const onError = vi.fn<(error: unknown) => void>();
    const { prelude } = await prerender(
        <GlobalError error={BROKEN_ON_SERVER} retry={vi.fn()} />,
        { onError },
    );
    const page = new DOMParser().parseFromString(
        await new Response(prelude).text(),
        'text/html',
    );

    expect(onError.mock.calls).toEqual([]);
    expect(page.title).toBe('Something went wrong');
    expect(page.querySelector('h1')?.textContent).toBe('Something went wrong.');
    expect(page.querySelector('button')?.textContent).toBe('Try again');
    expect(page.querySelector('a')?.getAttribute('href')).toBe(routes.home);
    expect(page.body.textContent).toContain('Error number: 4521');
});

it('still says what happened when the rest of the page cannot load', async () => {
    vi.resetModules();
    vi.doMock('~/components/GlobalErrorScreen', () => {
        throw new Error('chunk lost');
    });
    const { default: LastPage } = await import('~/app/global-error');
    const { prelude } = await prerender(
        <LastPage error={BROKEN_ON_SERVER} retry={vi.fn()} />,
    );
    const page = new DOMParser().parseFromString(
        await new Response(prelude).text(),
        'text/html',
    );

    expect(page.querySelector('h1')?.textContent).toBe('Something went wrong.');
    expect(page.querySelector('button')?.textContent).toBe('Try again');
    expect(page.body.textContent).toContain('Error number: 4521');
});
