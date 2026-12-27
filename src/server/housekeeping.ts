import 'server-only';
import { milliseconds } from 'date-fns';

import { captureError } from '~/lib/observability/logger';
import { clearOldCounts } from '~/lib/observability/requestCounts';

const EVERY_MS = milliseconds({ hours: 1 });

export function startHousekeeping(): void {
    setInterval(() => void clear(), EVERY_MS).unref();
}

async function clear(): Promise<void> {
    try {
        await clearOldCounts();
    } catch (error) {
        captureError(error, { tag: 'housekeeping' });
    }
}
