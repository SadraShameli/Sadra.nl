import { act, Activity, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

import { settle } from '~tests/unit/app/auth/authScreen';

export interface LeavablePage {
    readonly close: () => void;
    readonly leave: () => Promise<void>;
    readonly show: () => Promise<void>;
}

export async function openLeavablePage(
    drawPage: () => ReactNode,
    frameOf: (page: ReactNode) => ReactNode = (page) => page,
): Promise<LeavablePage> {
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    const draw = (mode: 'hidden' | 'visible') =>
        act(async () => {
            root.render(
                frameOf(<Activity mode={mode}>{drawPage()}</Activity>),
            );
            await settle();
        });
    await draw('visible');
    return {
        close: () => {
            act(() => root.unmount());
            container.remove();
        },
        leave: () => draw('hidden'),
        show: () => draw('visible'),
    };
}
