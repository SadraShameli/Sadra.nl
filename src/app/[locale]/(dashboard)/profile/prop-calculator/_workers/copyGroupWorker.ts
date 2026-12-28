/// <reference lib="webworker" />

import {
    WorkerTaskEventKind,
    type WorkerTaskMessage,
    type WorkerTaskRequest,
} from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/workerTaskState';

import { simulateGroupOutcomeOf } from './copyGroupJobs';
import type {
    CopyGroupWorkerOutcome,
    CopyGroupWorkerRequest,
} from './copyGroupWorkerMessages';

self.addEventListener(
    'message',
    (event: MessageEvent<WorkerTaskRequest<CopyGroupWorkerRequest>>) => {
        const { request, runId } = event.data;
        const message: WorkerTaskMessage<never, CopyGroupWorkerOutcome> = {
            kind: WorkerTaskEventKind.Done,
            result: simulateGroupOutcomeOf(request),
            runId,
        };
        self.postMessage(message);
    },
);
