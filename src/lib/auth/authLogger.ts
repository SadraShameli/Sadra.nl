import 'server-only';
import type { BetterAuthOptions } from 'better-auth';

import { isAPIError } from 'better-auth/api';
import { ZodError } from 'zod';

import { type Fields, logger } from '~/lib/observability/logger';
import { serializeError } from '~/lib/observability/Redaction';
import { reportToSentry } from '~/lib/observability/serverReports';

type AuthLogger = NonNullable<BetterAuthOptions['logger']>;
type AuthLogLevel = Parameters<NonNullable<AuthLogger['log']>>[0];

const FIRST_SERVER_ERROR = 500;
const STALE_STATE = /^state_(?!generation)/u;

function describedDetail(detail: unknown): unknown {
    return detail instanceof Error ? serializeError(detail) : detail;
}

function isExpected(error: Error): boolean {
    return (
        isRefusal(error) ||
        error instanceof ZodError ||
        ('code' in error && STALE_STATE.test(String(error.code)))
    );
}

function isRefusal(error: unknown): boolean {
    return isAPIError(error) && error.statusCode < FIRST_SERVER_ERROR;
}

function write(level: AuthLogLevel, message: string, details: Fields): void {
    switch (level) {
        case 'debug': {
            logger.debug(message, details);
            return;
        }
        case 'error': {
            logger.error(message, details);
            return;
        }
        case 'info': {
            logger.info(message, details);
            return;
        }
        case 'warn': {
            logger.warn(message, details);
            return;
        }
    }
}

export const authLogger = {
    log: (
        level: AuthLogLevel,
        message: string,
        ...details: unknown[]
    ): void => {
        write(level, `[auth] ${message}`, {
            details: details.map((detail) => describedDetail(detail)),
        });
        if (level !== 'error') return;
        const parts: readonly unknown[] = [message, ...details];
        for (const part of parts) {
            if (part instanceof Error && !isExpected(part)) {
                reportToSentry(part, 'auth');
            }
        }
    },
} satisfies AuthLogger;

export function logApiError(error: unknown): void {
    if (!isRefusal(error)) authLogger.log('error', 'A request failed', error);
}
