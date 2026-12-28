import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lateWindows } from '~tests/unit/lateWindows';

import { AuthStage } from '~/app/[locale]/(auth)/_components/AuthStage';
import { DashboardFrame } from '~/app/[locale]/(dashboard)/_components/DashboardFrame';
import { BackdropCanvas } from '~/components/atmosphere/BackdropCanvas';
import { PageBackdrop } from '~/components/atmosphere/PageBackdrop';
import { Backdrop } from '~/lib/site/atmosphere/Backdrop';

const renderer = vi.hoisted(() => ({ dispose: vi.fn(), draw: vi.fn() }));

vi.mock('~/lib/site/atmosphere/openRenderer', () => ({
    openRenderer: () => renderer,
}));
vi.mock('~/lib/site/atmosphere/BackdropRenderer', () => ({
    BackdropRenderer: vi.fn(),
}));

const FRAME_MS = 16;

describe('the animated background', () => {
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.useFakeTimers();
        vi.stubGlobal('requestAnimationFrame', (draw: FrameRequestCallback) =>
            setTimeout(() => draw(0), FRAME_MS),
        );
        vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
        vi.stubGlobal('scrollY', 0);
        HTMLElement.prototype.animate = vi.fn();
        const container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    async function framesOn(page: ReactNode): Promise<number> {
        act(() => {
            root.render(
                <>
                    <BackdropCanvas />
                    {page}
                </>,
            );
        });
        await lateWindows();
        renderer.draw.mockClear();
        act(() => {
            vi.advanceTimersByTime(FRAME_MS * 10);
        });
        return renderer.draw.mock.calls.length;
    }

    it('draws on the pages that ask for a background and nowhere else', async () => {
        const home = <PageBackdrop backdrop={Backdrop.Silk} />;
        expect(await framesOn(home)).toBeGreaterThan(8);
        expect(await framesOn(<AuthStage>Log in</AuthStage>)).toBeGreaterThan(8);
        expect(await framesOn(<DashboardFrame>Overview</DashboardFrame>)).toBe(
            0,
        );
        expect(await framesOn(home)).toBeGreaterThan(8);
    });

    it('rests when the visitor has scrolled past the silk, not on halftone', async () => {
        vi.stubGlobal('scrollY', window.innerHeight * 2);
        expect(await framesOn(<PageBackdrop backdrop={Backdrop.Silk} />)).toBe(
            0,
        );
        expect(
            await framesOn(<PageBackdrop backdrop={Backdrop.Halftone} />),
        ).toBeGreaterThan(8);
    });
});
