import { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';

import { useFixedColumnRoom } from '~/components/useFixedColumnRoom';

const WIDTHS: Readonly<Record<string, number>> = { end: 48, start: 180 };

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

function ExampleTable({ isScrollable }: { readonly isScrollable: boolean }) {
    const scroller = useRef<HTMLDivElement>(null);
    useFixedColumnRoom(scroller, isScrollable);
    return (
        <div id="scroller" ref={scroller}>
            <table>
                <thead>
                    <tr>
                        <th data-fixed-at="start">Name</th>
                        <th>Value</th>
                        <th data-fixed-at="end">Actions</th>
                    </tr>
                </thead>
            </table>
        </div>
    );
}

it('tells a table that scrolls how wide its fixed columns are', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal(
        'ResizeObserver',
        class {
            disconnect = vi.fn();

            constructor(private readonly measure: () => void) {}

            observe(): void {
                this.measure();
            }
        },
    );
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
        function (this: HTMLElement) {
            return WIDTHS[this.dataset.fixedAt ?? ''] ?? 0;
        },
    );
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    const room = () => {
        const scroller = document.querySelector<HTMLElement>('#scroller');
        return ['--bars-start', '--bars-end'].map((name) =>
            scroller?.style.getPropertyValue(name),
        );
    };
    act(() => root.render(<ExampleTable isScrollable />));
    expect(room()).toEqual(['180px', '48px']);
    act(() => root.render(<ExampleTable isScrollable={false} />));
    expect(room()).toEqual(['', '']);
    act(() => root.unmount());
});
