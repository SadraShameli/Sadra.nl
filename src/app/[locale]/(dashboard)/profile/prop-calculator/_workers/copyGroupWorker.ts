/// <reference lib="webworker" />

import {
    WorkerTaskEventKind,
    type WorkerTaskMessage,
    type WorkerTaskRequest,
} from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/workerTaskState';

import type {
    CopyGroupWorkerOutcome,
    CopyGroupWorkerRequest,
} from './copyGroupWorkerMessages';

import { simulateGroupOutcomeOf } from './copyGroupJobs';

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
