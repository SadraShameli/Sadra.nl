import type { StageCommand } from './stageMessages';

import { StageHost, type StageHostScope } from './StageHost';

declare const self: StageHostScope & {
    addEventListener: (
        type: 'message',
        listener: (event: MessageEvent<StageCommand>) => void,
    ) => void;
};

const host = new StageHost(self);

self.addEventListener('message', ({ data }) => host.obey(data));
