import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { Slot } from '@radix-ui/react-slot';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HubToolCards } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/HubToolCards';
import { IntentLink } from '~/components/IntentLink';
import { routes } from '~/lib/site/routes';

vi.mock('next/link', () => ({
    default: ({
        children,
        prefetch,
        ...properties
    }: ComponentProps<'a'> & { prefetch: 'auto' | boolean }) => (
        <a data-ahead={prefetch} {...properties}>
            {children}
        </a>
    ),
}));

const REST_MS = 80;
const FIXED_PREFETCH =
    /\sprefetch(?=\s*\/?>|\s+[\w{]|=(?:["']|\{(?:true|false|["'])))/u;

function ContactLink() {
    return <IntentLink href={routes.contact}>Go</IntentLink>;
}

describe('a page that is loaded ahead', () => {
    let container: HTMLDivElement;
    let root: Root;

    const link = () => {
        const found = container.querySelector('a');
        if (found === null) throw new Error('no link');
        return found;
    };
    const isLoadedAhead = () => link().dataset.ahead === 'true';

    function render(node: ReactNode): void {
        act(() => root.render(node));
    }

    function point(type: 'pointerout' | 'pointerover'): void {
        act(() => {
            link().dispatchEvent(new PointerEvent(type, { bubbles: true }));
        });
    }

    function wait(time: number): void {
        act(() => {
            vi.advanceTimersByTime(time);
        });
    }

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.useFakeTimers();
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('has its frame loaded ahead before anybody reaches it', () => {
        render(<ContactLink />);
        expect(link().dataset.ahead).toBe('auto');
    });

    it.each([
        { name: 'a link', Shown: ContactLink },
        { name: 'a card of a tool', Shown: HubToolCards },
    ])('waits until the pointer rests on $name', ({ Shown }) => {
        render(<Shown />);
        point('pointerover');
        wait(REST_MS - 1);
        expect(isLoadedAhead()).toBe(false);
        wait(1);
        expect(isLoadedAhead()).toBe(true);
    });

    it('is not asked for by a pointer that only passes', () => {
        render(<ContactLink />);
        point('pointerover');
        wait(REST_MS - 1);
        point('pointerout');
        wait(REST_MS);
        expect(isLoadedAhead()).toBe(false);
    });

    it('is asked for at once when the keyboard reaches the link', () => {
        render(<ContactLink />);
        act(() => link().focus());
        expect(isLoadedAhead()).toBe(true);
    });

    it('is loaded ahead from the menu of a row, which keeps its own handlers', () => {
        const passed = vi.fn();
        render(
            <Slot onFocus={passed} onPointerEnter={passed}>
                <IntentLink href={routes.resume.cv('1')}>Edit</IntentLink>
            </Slot>,
        );
        point('pointerover');
        act(() => link().focus());
        expect(passed).toHaveBeenCalledTimes(2);
        expect(isLoadedAhead()).toBe(false);
        wait(REST_MS);
        expect(isLoadedAhead()).toBe(true);
    });

    it.each([
        ['lifting/_components/HistoryView.tsx', 'routes.lifting.workout('],
        [
            'lifting/_components/programs/ProgramRow.tsx',
            'routes.lifting.program(',
        ],
        [
            'lifting/_components/ExercisesBrowser.tsx',
            'routes.lifting.exercise(',
        ],
        ['accounting/_components/useRunColumns.tsx', 'routes.accounting.run('],
        [
            'prop-calculator/accounts/_components/AccountsTable.tsx',
            'routes.propCalculator.accounts.detail(',
        ],
    ])('is what the list in %s opens its rows with', (list, address) => {
        const source = readFileSync(
            path.join(
                process.cwd(),
                'src/app/[locale]/(dashboard)/profile',
                list,
            ),
            'utf8',
        );
        const [, opened = ''] = source.split(/<IntentLink\b/u);
        expect(opened.slice(0, opened.indexOf('</IntentLink>'))).toContain(
            address,
        );
    });

    it('is not asked for again when the numbers in its address change', () => {
        const at = (stop: number) => (
            <IntentLink
                href={`${routes.propCalculator.positionSize}?stop=${stop}`}
            >
                Go
            </IntentLink>
        );
        render(at(1));
        point('pointerover');
        wait(REST_MS);
        expect(isLoadedAhead()).toBe(true);
        render(at(2));
        expect(isLoadedAhead()).toBe(false);
    });

    it('waits for the pointer to rest when a menu focuses each item it passes', () => {
        render(<ContactLink />);
        point('pointerover');
        act(() => link().focus());
        expect(isLoadedAhead()).toBe(false);
        point('pointerout');
        wait(REST_MS);
        expect(isLoadedAhead()).toBe(false);
        act(() => link().blur());
        act(() => link().focus());
        expect(isLoadedAhead()).toBe(true);
    });

    it('is never switched on or off for good on a single link', () => {
        for (const fixed of [
            '<Link href={href} prefetch>',
            '<Link prefetch href={href}>',
            '<Link\n    prefetch\n>',
            '<Link href={href} prefetch={true} />',
            '<Link href={href} prefetch={false}>',
            '<Link href={href} prefetch="auto">',
        ])
            expect(fixed).toMatch(FIXED_PREFETCH);
        const source = path.join(process.cwd(), 'src');
        expect(
            globSync('**/*.tsx', { cwd: source }).filter((name) =>
                FIXED_PREFETCH.test(
                    readFileSync(path.join(source, name), 'utf8'),
                ),
            ),
        ).toEqual([]);
    });
});
