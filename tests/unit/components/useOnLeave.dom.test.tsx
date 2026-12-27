import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useOnLeave } from '~/components/useOnLeave';

let container: HTMLDivElement;
let root: Root;

function Secret() {
    const [text, setText] = useState('Quartz-Lantern');
    useOnLeave(() => setText(''));
    return <output>{text}</output>;
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => {
        root.render(<Secret />);
    });
});

afterEach(() => {
    act(() => {
        root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
});

it('forgets before the browser puts the whole page away', () => {
    expect(container.textContent).toBe('Quartz-Lantern');
    window.dispatchEvent(new Event('pagehide'));
    expect(container.textContent).toBe('');
});
