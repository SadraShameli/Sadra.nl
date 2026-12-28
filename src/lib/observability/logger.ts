import 'server-only';
import pino, { type Logger as PinoLogger } from 'pino';

import {
    logLine,
    MAX_CAUSE_DEPTH,
    redactedFields,
    serializeError,
} from '~/lib/observability/Redaction';
import { reportToSentry } from '~/lib/observability/serverReports';

interface CaptureContext {
    fields?: Fields;
    tag: string;
}

type Fields = Record<string, unknown>;

type Level = 'debug' | 'error' | 'fatal' | 'info' | 'trace' | 'warn';

class AppLogger {
    private readonly pino: PinoLogger;

    constructor(pinoLogger?: PinoLogger) {
        this.pino = pinoLogger ?? buildBaseLogger();
    }

    child(bindings: Fields): AppLogger {
        return new AppLogger(this.pino.child(redactedFields(bindings)));
    }

    debug(message: string, fields?: Fields): void {
        this.pino.debug(redactedFields(fields), logLine(message));
    }

    error(message: string, fields?: Fields): void {
        this.pino.error(redactedFields(fields), logLine(message));
    }

    fatal(message: string, fields?: Fields): void {
        this.pino.fatal(redactedFields(fields), logLine(message));
    }

    info(message: string, fields?: Fields): void {
        this.pino.info(redactedFields(fields), logLine(message));
    }

    warn(message: string, fields?: Fields): void {
        this.pino.warn(redactedFields(fields), logLine(message));
    }
}

function buildBaseLogger(): PinoLogger {
    const isDevelopment = process.env.NODE_ENV !== 'production';
    const level = process.env.LOG_LEVEL ?? (isDevelopment ? 'debug' : 'info');

    return pino({
        base: null,
        formatters: {
            level: (label) => ({ level: label }),
        },
        level,
        timestamp: pino.stdTimeFunctions.isoTime,
        ...(isDevelopment && {
            transport: {
                options: {
                    colorize: true,
                    ignore: 'pid,hostname',
                    translateTime: 'HH:MM:ss.l',
                },
                target: 'pino-pretty',
            },
        }),
    });
}

export const logger = new AppLogger();

export function captureError(error: unknown, context?: CaptureContext): void {
    const tag = context?.tag ?? 'app';
    const fields = context?.fields ?? {};

    logger.error(`[${tag}] ${deepestMessage(error)}`, {
        ...fields,
        err: serializeError(error),
    });

    reportToSentry(error, tag);
}

function deepestMessage(error: unknown): string {
    if (!(error instanceof Error)) return logLine(String(error));
    let cursor: unknown = error;
    let last = logLine(error.message);
    let depth = 0;
    while (
        cursor instanceof Error &&
        cursor.cause !== undefined &&
        cursor.cause !== null &&
        depth < MAX_CAUSE_DEPTH
    ) {
        cursor = cursor.cause;
        if (cursor instanceof Error && cursor.message) {
            last = logLine(cursor.message);
        }
        depth += 1;
    }
    return last;
}

export type { Fields, Level };
