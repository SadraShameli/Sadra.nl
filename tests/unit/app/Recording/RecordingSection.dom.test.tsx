import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { lazyPartsLoaded } from '../../../stubs/lazyParts';

vi.mock('~/trpc/react', async () => {
    const { trpcDoubleReact } = await import('../../../stubs/trpcDouble');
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

const session = vi.hoisted((): { current: null | object } => ({
    current: null,
}));
vi.mock('~/lib/auth/server', () => ({
    getServerSession: () => Promise.resolve(session.current),
}));

const { RecordingPlayer } =
    await import('~/app/[locale]/(app)/_components/Recording/RecordingPlayer');
const { SessionRecordings } =
    await import('~/app/[locale]/(app)/_components/Recording/RecordingSection');

it('says the recordings could not be loaded instead of calling them missing', () => {
    const html = renderToStaticMarkup(<RecordingPlayer />);
    expect(html).toContain('Could not load recordings.');
    expect(html).not.toContain('No recordings yet');
});

it('shows a visitor one line with a login link and no player', async () => {
    session.current = null;
    const html = renderToStaticMarkup(await SessionRecordings());
    expect(html).toContain('Log in to listen to the recordings.');
    expect(html).toContain('/login');
    expect(html).not.toContain('app-recording__playback-controls');
    expect(html).not.toContain('<audio');
});

it('shows the player to someone who is logged in', async () => {
    session.current = { user: { id: 'u1' } };
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    const root = createRoot(container);
    const player = await SessionRecordings();
    act(() => root.render(player));
    await lazyPartsLoaded();
    expect(container.getHTML()).toContain('app-recording__playback-controls');
    expect(container.getHTML()).not.toContain('Log in to listen');
    act(() => root.unmount());
    vi.unstubAllGlobals();
});
