import type pg from 'pg';

import { TRPCError } from '@trpc/server';
import { APIError } from 'better-auth/api';
import { NextRequest } from 'next/server';
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { GET as askTrpc } from '~/app/(app)/api/trpc/[trpc]/route';
import { TimedOutError } from '~/lib/accounting/core/ExplainedError';
import { RateLimitError } from '~/lib/accounting/core/provider-error';
import { tellFailure } from '~/lib/accounting/core/tellFailure';
import { closeSession } from '~/lib/accounting/providers/closeSession';
import { MoneybirdApiError } from '~/lib/accounting/providers/moneybird/errors';
import { authLogger, logApiError } from '~/lib/auth/authLogger';
import { PAGE_OWNER_HEADER } from '~/lib/auth/pageOwner';
import { errorText } from '~/lib/i18n/ErrorText';
import { logger } from '~/lib/observability/logger';
import { holdsData } from '~/lib/observability/scrub';
import { restErrorResponse } from '~/server/api/restRequest';
import { prefetch } from '~/trpc/server';

import { posixPath } from './posixPath';

const SOURCE = path.join(process.cwd(), 'src');
const ONLY_LOGS = /\b(?:console|logger)\.(?:error|fatal|warn)\(/u;
const SAYS_NOTHING = /\bcatch(?:\s*\(\w+\))?\s*\{\s*\}/u;
const READS_DATABASE = "from '~/server/db'";
const ON_SERVER = /^(?:lib|server|trpc)\//u;
const BROWSER_CANNOT_PLAY_OR_DRAW = [
    'app/[locale]/(app)/_components/Recording/RecordingPlayer.tsx',
    'app/[locale]/(app)/_components/Recording/useAudioPlayer.ts',
    'app/[locale]/(app)/_components/home/about/record/useSpotifyRecord.ts',
    'app/[locale]/(app)/_components/home/stage/useStage.ts',
    'components/AutoplayVideo.tsx',
    'lib/site/atmosphere/openPointRenderer.ts',
];
const EXPECTED_ANSWERS = [
    'lib/accounting/core/tellFailure.ts',
    'server/api/routers/iot/reading.ts',
];
const COMMAND_LINE = [
    'server/db/migrate.ts',
    'server/db/seeds/resume/ResumeSeedDocuments.ts',
];
const REPORTERS = [
    'lib/auth/authLogger.ts',
    'lib/observability/browser-reports.ts',
    'lib/observability/logger.ts',
];

const reportCaught = vi.hoisted(() =>
    vi.fn<(error: unknown, place: string) => void>(),
);
const forNobody = vi.hoisted(() => vi.fn((work: () => unknown) => work()));
const nameVisitor = vi.hoisted(() => vi.fn<(id: string) => void>());
const getSession = vi.hoisted(() => vi.fn<() => Promise<unknown>>());
const lost = vi.hoisted(
    (): { connection: ((error: Error) => void) | null } => ({
        connection: null,
    }),
);

vi.mock('~/lib/observability/server-sentry', () => ({
    forNobody,
    nameVisitor,
    reportCaught,
}));
vi.mock('~/lib/auth/server', () => ({
    auth: { api: { getSession } },
    getServerSession: getSession,
}));
vi.mock('~/environment', () => ({
    environment: {
        DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
        NODE_ENV: 'production',
    },
}));
vi.mock('~/server/api/root', async () => {
    const { createTRPCRouter, protectedProcedure, publicProcedure } =
        await import('~/server/api/trpc');
    return {
        appRouter: createTRPCRouter({
            broken: publicProcedure.query(() => {
                throw new Error('the disk is full');
            }),
            labelled: publicProcedure.query(() => {
                throw new TRPCError({
                    code: 'INTERNAL_SERVER_ERROR',
                    message: errorText('accounting.providerNotRegistered', {
                        provider: 'typed by somebody',
                    }),
                });
            }),
            private: protectedProcedure.query(() => null),
        }),
        createCaller: vi.fn(),
    };
});
vi.mock('pg', async (importOriginal) => {
    const original = await importOriginal<{ default: typeof pg }>();
    class IdlePool {
        on(_name: string, listener: (error: Error) => void) {
            lost.connection = listener;
        }
    }
    return { default: { ...original.default, Pool: IdlePool } };
});

const broken = new Error('the disk is full');
const errorLine = vi.fn();

function ask(procedure: string, headers = {}): Promise<Response> {
    return askTrpc(
        new NextRequest(`http://localhost/api/trpc/${procedure}`, { headers }),
    );
}

async function reported(): Promise<unknown[][]> {
    await vi.dynamicImportSettled();
    return reportCaught.mock.calls;
}

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://a@errors.example.test/1');
    errorLine.mockReset();
    vi.spyOn(logger, 'error').mockImplementation(errorLine);
    vi.spyOn(logger, 'warn').mockReturnValue(undefined);
    getSession.mockReset().mockResolvedValue(null);
    nameVisitor.mockReset();
    reportCaught.mockReset();
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('an error that our own code answers still reaches Sentry, once', () => {
    it('when the session cannot be read', async () => {
        const cause = new Error('no connection');
        getSession.mockRejectedValue(cause);

        expect((await ask('private')).status).toBe(500);
        expect(await reported()).toEqual([
            [expect.objectContaining({ cause }), 'trpc.context'],
        ]);
        expect(errorLine).toHaveBeenCalledOnce();
    });

    it('when the login library already told why the session cannot be read', async () => {
        const cause = new Error('Failed query');
        getSession.mockImplementation(() => {
            authLogger.log('error', 'INTERNAL_SERVER_ERROR', cause);
            return Promise.reject(
                new APIError('INTERNAL_SERVER_ERROR', { cause }),
            );
        });

        expect((await ask('private')).status).toBe(500);
        expect(await reported()).toEqual([[cause, 'auth']]);
    });

    it('when a procedure breaks', async () => {
        expect((await ask('broken')).status).toBe(500);
        expect(await reported()).toEqual([
            [expect.any(TRPCError), 'trpc.broken'],
        ]);
    });

    it('when its text may hold what a person typed, then marked as data', async () => {
        await ask('labelled');
        const [[error] = []] = await reported();

        expect(error).toBeInstanceOf(TRPCError);
        expect(holdsData(error)).toBe(true);
    });

    it.each([
        ['an error', broken],
        [
            'a fault of a procedure',
            new TRPCError({ code: 'INTERNAL_SERVER_ERROR' }),
        ],
    ])('when a device gets the answer: %s', async (_name, error) => {
        expect(restErrorResponse(error, 'iot.reading').status).toBe(500);
        expect(await reported()).toEqual([[error, 'iot.reading']]);
    });

    it('when a page loads its data ahead and goes on without it', async () => {
        const error = new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
        await prefetch({
            queryFn: () => Promise.reject(error),
            queryKey: ['ahead'],
        });

        expect(await reported()).toEqual([[error, 'trpc.prefetch']]);
    });

    it.each([
        ['a fault of our own', broken],
        ['a provider that is down', new MoneybirdApiError(503, 'gone')],
        ['no answer in time', new TimedOutError(errorText('trpc.internal'))],
    ])('when a step of an import fails: %s', async (_name, error) => {
        tellFailure(error, 'fetch');
        expect(await reported()).toEqual([[error, 'accounting.fetch']]);
    });

    it('when the session at a provider cannot be closed', async () => {
        await closeSession({ close: () => Promise.reject(broken) } as never);
        expect(await reported()).toEqual([[broken, 'accounting.close']]);
    });

    it.each([
        [
            'beside its message',
            () => authLogger.log('error', 'Failed to create user', broken),
        ],
        [
            'as its message',
            () => authLogger.log('error', broken as unknown as string),
        ],
        ['as its answer', () => logApiError(broken)],
    ])('when the login library names it %s', async (_name, log) => {
        log();
        expect(await reported()).toEqual([[broken, 'auth']]);
    });

    it('when a connection to the database is lost', async () => {
        await import('~/server/db');
        lost.connection?.(broken);
        expect(await reported()).toEqual([[broken, 'db.pool']]);
        expect(forNobody).toHaveBeenCalledOnce();
    });
});

describe('an expected answer is no error', () => {
    it.each([
        [
            'a page of somebody who is not logged in',
            async () => {
                expect((await ask('private')).status).toBe(401);
            },
        ],
        [
            'a device without a key',
            () => {
                restErrorResponse(
                    new TRPCError({ code: 'UNAUTHORIZED' }),
                    'iot.reading',
                );
                return Promise.resolve();
            },
        ],
        [
            'a refused booking',
            () => {
                tellFailure(new MoneybirdApiError(422, 'no'), 'post');
                return Promise.resolve();
            },
        ],
        [
            'too many requests to a provider',
            () => {
                tellFailure(new RateLimitError(1000), 'post');
                return Promise.resolve();
            },
        ],
        [
            'a login that is refused',
            () => {
                logApiError(new APIError('UNAUTHORIZED'));
                authLogger.log(
                    'error',
                    'INVALID_CALLBACK_REQUEST',
                    z.string().safeParse(1).error,
                );
                authLogger.log(
                    'error',
                    'Failed to parse state',
                    Object.assign(new Error('State mismatch'), {
                        code: 'state_mismatch',
                    }),
                );
                authLogger.log('error', 'Invalid origin');
                return Promise.resolve();
            },
        ],
    ])('%s', async (_name, answer) => {
        await answer();
        expect(await reported()).toEqual([]);
    });
});

it('names the account whose page asks, and nobody for a page of somebody else', async () => {
    getSession.mockResolvedValue({
        user: { email: 'mina@example.test', id: 'mina', role: 'user' },
    });
    await ask('private');
    expect(nameVisitor.mock.calls).toEqual([['mina']]);

    await ask('private', { [PAGE_OWNER_HEADER]: 'omid' });
    expect(nameVisitor).toHaveBeenCalledOnce();
});

describe('the code', () => {
    const files = globSync('**/*.{ts,tsx}', { cwd: SOURCE });
    const textOf = (file: string) =>
        readFileSync(path.join(SOURCE, file), 'utf8');
    const filesWith = (pattern: RegExp) =>
        files
            .filter((file) => pattern.test(textOf(file)))
            .map((file) => posixPath(file))
            .toSorted();

    it('never only writes an error in the log', () => {
        expect(filesWith(ONLY_LOGS)).toEqual(
            [
                ...BROWSER_CANNOT_PLAY_OR_DRAW,
                ...COMMAND_LINE,
                ...EXPECTED_ANSWERS,
                ...REPORTERS,
            ].toSorted(),
        );
    });

    it('names nobody while it reads the database for everybody', () => {
        const shared = filesWith(/'use cache'/u).filter((file) =>
            textOf(file).includes(READS_DATABASE),
        );
        expect(shared.length).toBeGreaterThan(2);
        expect(
            shared.filter((file) => !textOf(file).includes('asNobody(')),
        ).toEqual([]);
    });

    it('never drops an error on the server without a word', () => {
        expect(
            filesWith(SAYS_NOTHING).filter((file) => ON_SERVER.test(file)),
        ).toEqual([]);
    });
});
