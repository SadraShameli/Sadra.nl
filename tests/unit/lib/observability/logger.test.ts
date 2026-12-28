import { Writable } from 'node:stream';

import type pino from 'pino';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { captureError, logger } from '~/lib/observability/logger';
import { holdsData } from '~/lib/observability/scrub';
import { nameMember } from '~/lib/observability/serverReports';

const lines = vi.hoisted((): string[] => []);
const reports = vi.hoisted(() => ({
    nameVisitor: vi.fn(),
    reportCaught: vi.fn(),
}));

vi.mock('~/lib/observability/server-sentry', () => reports);
vi.mock('pino', async (importOriginal) => {
    const original = await importOriginal<{ default: typeof pino }>();
    const sink = new Writable({
        write: (chunk, _encoding, done) => {
            lines.push(String(chunk));
            done();
        },
    });
    const build = () => original.default({ level: 'debug' }, sink);
    return { default: Object.assign(build, { stdTimeFunctions: {} }) };
});

const SECRETS = {
    code: '739164',
    database: 'databasepassword3e8b',
    password: 'Quartz-Lantern-Harbor-97',
    pathToken: 'pathtoken4f9c2e7b',
    session: 'sessioncookie8d1a6c3e',
    urlToken: 'urltoken5b7e0f2d',
} as const;
const RESET_URL = `/api/auth/reset-password/${SECRETS.pathToken}?token=${SECRETS.urlToken}`;

const broken = new Error('the disk is full');

beforeEach(() => {
    lines.length = 0;
    vi.clearAllMocks();
});

afterEach(() => {
    vi.unstubAllEnvs();
});

it('writes no secret to the log', () => {
    logger.child({ link: RESET_URL }).info(`opened ${RESET_URL}`, {
        body: { otp: SECRETS.code, password: SECRETS.password },
        headers: { cookie: SECRETS.session },
        reason: new Error(`Failed to open ${RESET_URL}`),
    });
    captureError(
        new Error('outer', {
            cause: new Error(
                `Failed on ${RESET_URL} at postgres://site:${SECRETS.database}@localhost/site`,
            ),
        }),
        { fields: { token: SECRETS.urlToken }, tag: 'proof' },
    );
    const log = lines.join('');
    const leaked = Object.values(SECRETS).filter((secret) =>
        log.includes(secret),
    );

    expect(lines).toHaveLength(2);
    expect(log).toContain('Failed to open');
    expect(log).toContain('[proof] Failed on');
    expect(leaked).toEqual([]);
});

it('reports a caught error with its place, and keeps its fields in the log', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://a@errors.example.test/1');
    captureError(broken, { fields: { runId: 'run-1' }, tag: 'images' });
    await nameMember('mina');

    expect(lines.join('')).toContain('"runId":"run-1"');
    expect(reports.reportCaught).toHaveBeenCalledExactlyOnceWith(
        broken,
        'images',
    );
    expect(reports.nameVisitor).toHaveBeenCalledExactlyOnceWith('mina');
});

it('takes the words of an accounting error off its report, not off the log', () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://a@errors.example.test/1');
    const error = new Error('no booking for this amount');
    captureError(error, { tag: 'accounting.finish' });

    expect(lines.join('')).toContain('no booking for this amount');
    expect(holdsData(error)).toBe(true);
});

it('only writes the log without an address to report to', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    captureError(broken, { tag: 'images' });
    await nameMember('mina');

    expect(lines).toHaveLength(1);
    expect(reports.reportCaught).not.toHaveBeenCalled();
    expect(reports.nameVisitor).not.toHaveBeenCalled();
});
