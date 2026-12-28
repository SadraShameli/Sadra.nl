import { act, Activity } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useReadOnShow } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/useReadOnShow';

const source = { text: 'first' };

const readFirst = vi.fn(() => ({ text: source.text }));

function Probe({ read }: { readonly read: () => { readonly text: string } }) {
    return <output>{useReadOnShow(read)?.text ?? 'nothing'}</output>;
}

describe('useReadOnShow', () => {
    let container: HTMLDivElement;
    let root: Root;

    function render(mode: 'hidden' | 'visible', read = readFirst) {
        act(() => {
            root.render(
                <Activity mode={mode}>
                    <Probe read={read} />
                </Activity>,
            );
        });
    }

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        source.text = 'first';
        readFirst.mockClear();
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => {
            root.unmount();
        });
        container.remove();
        vi.unstubAllGlobals();
    });

    it('reads nothing on the server', () => {
        expect(renderToString(<Probe read={readFirst} />)).toContain('nothing');
        expect(readFirst).not.toHaveBeenCalled();
    });

    it('reads once when it is shown, not on every render', () => {
        render('visible');
        source.text = 'second';
        render('visible');
        expect(container.textContent).toBe('first');
        expect(readFirst).toHaveBeenCalledOnce();
    });

    it('reads again when a hidden page returns', () => {
        render('visible');
        render('hidden');
        source.text = 'second';
        render('visible');
        expect(container.textContent).toBe('second');
    });

    it('reads again with another reader', () => {
        render('visible');
        render(
            'visible',
            vi.fn(() => ({ text: 'other' })),
        );
        expect(container.textContent).toBe('other');
    });
});
