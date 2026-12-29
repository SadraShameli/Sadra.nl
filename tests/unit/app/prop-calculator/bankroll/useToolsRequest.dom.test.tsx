import { act, Activity, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    FakeWorker,
    projectionRequest,
    projectionResult,
} from '~tests/unit/app/prop-calculator/toolsWorkerFixtures';

import { useToolsRequest } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/bankroll/useToolsRequest';
import {
    type ToolsWorker,
    ToolsWorkerPhase,
} from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/useToolsWorker';

interface Latest {
    current: null | ToolsWorker;
}

function Harness({
    latest,
    requestKey,
}: {
    readonly latest: Latest;
    readonly requestKey: string;
}) {
    latest.current = useToolsRequest(requestKey, projectionRequest);
    return null;
}

function liveWorkers(): FakeWorker[] {
    return FakeWorker.instances.filter((worker) => !worker.terminated);
}

describe('useToolsRequest', () => {
    let root: Root;
    let container: HTMLElement;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        FakeWorker.instances = [];
        vi.stubGlobal('Worker', FakeWorker);
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    it('keeps one live worker for the request after the StrictMode double mount and reports its result', () => {
        const latest: Latest = { current: null };
        act(() => {
            root.render(
                <StrictMode>
                    <Harness latest={latest} requestKey="a" />
                </StrictMode>,
            );
        });

        const live = liveWorkers();
        expect(live).toHaveLength(1);
        const request = live[0]?.posted[0];
        expect(request).toBeDefined();

        act(() => {
            live[0]?.emit(
                'message',
                projectionResult((request as { runId: number }).runId),
            );
        });
        expect(latest.current?.state.phase).toBe(ToolsWorkerPhase.Succeeded);
    });

    it('does not request again when the key is unchanged and requests again when it changes', () => {
        const latest: Latest = { current: null };
        act(() => {
            root.render(<Harness latest={latest} requestKey="a" />);
        });
        act(() => {
            root.render(<Harness latest={latest} requestKey="a" />);
        });
        expect(FakeWorker.instances).toHaveLength(1);

        act(() => {
            root.render(<Harness latest={latest} requestKey="b" />);
        });
        expect(FakeWorker.instances).toHaveLength(2);
        expect(liveWorkers()).toHaveLength(1);
    });

    describe('on a page that is left and comes back', () => {
        const latest: Latest = { current: null };

        function show(mode: 'hidden' | 'visible') {
            act(() => {
                root.render(
                    <Activity mode={mode}>
                        <Harness latest={latest} requestKey="a" />
                    </Activity>,
                );
            });
        }

        function finish() {
            const [worker] = liveWorkers();
            const request = worker?.posted[0] as { runId: number };
            act(() => {
                worker?.emit('message', projectionResult(request.runId));
            });
        }

        it('keeps a finished result and does not calculate again', () => {
            show('visible');
            finish();
            show('hidden');
            show('visible');
            expect(FakeWorker.instances).toHaveLength(1);
            expect(latest.current?.state.phase).toBe(
                ToolsWorkerPhase.Succeeded,
            );
        });

        it('starts again what was not finished', () => {
            show('visible');
            show('hidden');
            expect(liveWorkers()).toHaveLength(0);
            show('visible');
            expect(liveWorkers()).toHaveLength(1);
            finish();
            expect(latest.current?.state.phase).toBe(
                ToolsWorkerPhase.Succeeded,
            );
        });
    });
});
