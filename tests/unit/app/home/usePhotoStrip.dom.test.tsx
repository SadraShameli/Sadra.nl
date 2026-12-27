import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { usePhotoStrip } from '~/app/[locale]/(app)/_components/home/about/usePhotoStrip';

const sizes: (() => void)[] = [];
let container: HTMLDivElement;
let root: Root;

function Strip() {
    const track = useRef<HTMLDivElement>(null);
    const view = useRef<HTMLDivElement>(null);
    const row = useRef<HTMLUListElement>(null);
    usePhotoStrip(track, view, row);
    return (
        <div ref={track}>
            <div ref={view}>
                <ul ref={row} />
            </div>
        </div>
    );
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(measure: () => void) {
                sizes.push(measure);
            }
            disconnect = vi.fn();
            observe = vi.fn();
        },
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => root.render(<Strip />));
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    sizes.length = 0;
    vi.unstubAllGlobals();
});

it('is a stop for the keyboard only while the row scrolls by itself', () => {
    const row = container.querySelector('ul');
    if (row === null) throw new Error('no row');
    const measure = () => act(() => sizes.forEach((changed) => changed()));
    row.style.overflowX = 'auto';
    measure();
    expect(row.getAttribute('tabindex')).toBe('0');
    row.style.overflowX = 'visible';
    measure();
    expect(row.getAttribute('tabindex')).toBeNull();
});
