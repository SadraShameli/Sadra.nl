import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { useWarnBeforeUnload } from '~/components/useWarnBeforeUnload';

function Page({ isNeeded }: { readonly isNeeded: boolean }) {
    useWarnBeforeUnload(isNeeded);
    return null;
}

it('asks before the tab closes only while something is still being sent', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const root = createRoot(document.createElement('div'));
    const isAsked = () => {
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
    };
    act(() => root.render(<Page isNeeded />));
    expect(isAsked()).toBe(true);
    act(() => root.render(<Page isNeeded={false} />));
    expect(isAsked()).toBe(false);
    act(() => root.unmount());
    vi.unstubAllGlobals();
});
