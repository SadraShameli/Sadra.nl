import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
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
    }: ComponentProps<'a'> & { prefetch: boolean }) => (
        <a data-ahead={prefetch} {...properties}>
            {children}
        </a>
    ),
}));

const REST_MS = 80;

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

    it('is never switched off for good on a single link', () => {
        const source = path.join(process.cwd(), 'src');
        expect(
            globSync('**/*.tsx', { cwd: source }).filter((name) =>
                readFileSync(path.join(source, name), 'utf8').includes(
                    'prefetch={false}',
                ),
            ),
        ).toEqual([]);
    });
});
