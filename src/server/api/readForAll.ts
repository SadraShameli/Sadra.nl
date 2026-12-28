import 'server-only';
import { TRPCError } from '@trpc/server';

import { captureError } from '~/lib/observability/logger';
import { asNobody } from '~/lib/observability/serverReports';
import { isFault } from '~/server/api/callerError';

export function readForAll<Result>(
    tag: string,
    read: () => Promise<Result>,
): Promise<Result> {
    return asNobody(async () => {
        try {
            return await read();
        } catch (error) {
            if (!(error instanceof TRPCError)) captureError(error, { tag });
            else if (isFault(error)) {
                captureError(error.cause ?? error, { tag });
            }
            throw error;
        }
    });
}
