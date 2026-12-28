import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { lazyPartsLoaded } from '~tests/stubs/lazyParts';

vi.mock('~/trpc/react', async () => {
    const { trpcDoubleReact } = await import('~tests/stubs/trpcDouble');
    return trpcDoubleReact({
        procedures: {
            recording: {
                getRecordingsNoFile: {
                    query: () => ({
                        data: undefined,
                        isError: true,
                        isPending: false,
                        refetch: vi.fn(),
                    }),
                },
            },
        },
        TRPCReactProvider: ({ children }: { children: ReactNode }) => children,
    });
});

const { RecordingPlayer } =
    await import('~/app/[locale]/(app)/_components/Recording/RecordingPlayer');
const { NearRecordingPlayer } =
    await import('~/app/[locale]/(app)/_components/Recording/NearRecordingPlayer');

it('says the recordings could not be loaded instead of calling them missing', () => {
    const html = renderToStaticMarkup(<RecordingPlayer />);
    expect(html).toContain('Could not load recordings.');
    expect(html).not.toContain('No recordings yet');
});

it('holds the place of the player until a visitor comes near', () => {
    const html = renderToStaticMarkup(<NearRecordingPlayer />);
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('app-recording__playback-controls');
});

it('shows a visitor who comes near the player, without a login', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('IntersectionObserver', undefined);
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () => {
        root.render(<NearRecordingPlayer />);
        await Promise.resolve();
    });
    await lazyPartsLoaded();
    expect(container.getHTML()).toContain('app-recording__playback-controls');
    expect(container.getHTML()).not.toContain('/login');
    act(() => root.unmount());
    vi.unstubAllGlobals();
});
