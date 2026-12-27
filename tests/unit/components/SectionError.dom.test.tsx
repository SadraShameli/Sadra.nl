import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyPartsLoaded } from '~tests/stubs/lazyParts';

import { SectionError, SectionErrorScope } from '~/components/SectionError';

const report = vi.fn();
const PAGE_FAILURE = new Error('The resume query failed.');

describe('SectionError', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('reportError', report);
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        report.mockClear();
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => {
            root.unmount();
        });
        container.remove();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    async function render(
        scope: SectionErrorScope,
        retry = vi.fn<() => void>(),
        error: Error = PAGE_FAILURE,
    ) {
        act(() => {
            root.render(
                <SectionError
                    error={error}
                    retry={retry}
                    scope={scope}
                    section="The resume"
                />,
            );
        });
        await lazyPartsLoaded();
    }

    function pressTryAgain() {
        act(() => {
            [...container.querySelectorAll('button')]
                .find(({ textContent }) => textContent === 'Try again')
                ?.click();
        });
    }

    const isPowered = () =>
        container.querySelector<HTMLElement>('.object')?.dataset.powered;

    it.each([
        { headings: 1, mains: 1, scope: SectionErrorScope.Page },
        { headings: 1, mains: 0, scope: SectionErrorScope.Dashboard },
        { headings: 0, mains: 0, scope: SectionErrorScope.Panel },
    ])(
        'names the broken part, reports it and retries in the $scope scope',
        async ({ headings, mains, scope }) => {
            const retry = vi.fn<() => void>();
            await render(scope, retry);

            expect(container.textContent).toContain(
                'The resume could not load',
            );
            expect(container.querySelectorAll('h1')).toHaveLength(headings);
            expect(container.querySelectorAll('main')).toHaveLength(mains);
            expect(container.querySelectorAll('[role="alert"]')).toHaveLength(
                scope === SectionErrorScope.Panel ? 1 : 0,
            );
            expect(report).toHaveBeenCalledExactlyOnceWith(PAGE_FAILURE);
            expect(container.textContent).not.toContain('Error number');

            pressTryAgain();
            expect(retry).toHaveBeenCalledOnce();
        },
    );

    it.each(Object.values(SectionErrorScope))(
        'shows the number of what broke on the server in the %s scope, and leaves the report to the server',
        async (scope) => {
            const error = Object.assign(new Error('gone'), { digest: '4521' });
            await render(scope, undefined, error);

            expect(container.textContent).toContain('Error number: 4521');
            expect(report).not.toHaveBeenCalled();
        },
    );

    it.each(Object.values(SectionErrorScope))(
        'waits for a connection in the %s scope and then tries once by itself',
        async (scope) => {
            const connection = vi.spyOn(navigator, 'onLine', 'get');
            connection.mockReturnValue(false);
            const retry = vi.fn<() => void>();
            await render(scope, retry);

            pressTryAgain();
            expect(retry).not.toHaveBeenCalled();
            expect(container.textContent).toContain(
                'Waiting for a connection…',
            );

            connection.mockReturnValue(true);
            act(() => {
                window.dispatchEvent(new Event('online'));
            });
            act(() => {
                window.dispatchEvent(new Event('online'));
            });
            expect(retry).toHaveBeenCalledOnce();
            expect(container.textContent).toContain('Try again');
        },
    );

    it('tries on a second press, whatever the browser says about the connection', async () => {
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
        const retry = vi.fn<() => void>();
        await render(SectionErrorScope.Page, retry);
        pressTryAgain();
        expect(retry).not.toHaveBeenCalled();
        act(() => {
            container.querySelector('button')?.click();
        });
        expect(retry).toHaveBeenCalledOnce();
        expect(container.textContent).toContain('Try again');
    });

    it('tries nothing any more once the person has left the page', async () => {
        const connection = vi.spyOn(navigator, 'onLine', 'get');
        connection.mockReturnValue(false);
        const retry = vi.fn<() => void>();
        await render(SectionErrorScope.Page, retry);
        pressTryAgain();
        act(() => {
            root.render(null);
        });
        connection.mockReturnValue(true);
        window.dispatchEvent(new Event('online'));
        expect(retry).not.toHaveBeenCalled();
    });

    it('throws the switch on for a retry and lets it trip again', async () => {
        await render(SectionErrorScope.Page);
        vi.useFakeTimers();
        expect(isPowered()).toBe('false');

        pressTryAgain();
        expect(isPowered()).toBe('true');

        act(() => {
            vi.runAllTimers();
        });
        expect(isPowered()).toBe('false');
        vi.useRealTimers();
    });
});
