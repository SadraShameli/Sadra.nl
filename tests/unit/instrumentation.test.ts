import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const checkImageLibrary = vi.hoisted(() => vi.fn());
const startHousekeeping = vi.hoisted(() => vi.fn());
const startMail = vi.hoisted(() => vi.fn());
const endWithoutWaiting = vi.hoisted(() => vi.fn());
const reports = vi.hoisted(() => ({
    reportRequestError: vi.fn(),
    startServerReports: vi.fn(),
}));

const DSN = 'https://invented@errors.example.test/1';

vi.mock('~/lib/observability/server-sentry', () => reports);
vi.mock('~/server/email/mail', () => ({ startMail }));
vi.mock('~/server/housekeeping', () => ({ startHousekeeping }));
vi.mock('~/server/imageLibrary', () => ({ checkImageLibrary }));
vi.mock('~/server/stopping', () => ({ endWithoutWaiting }));

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
});

afterEach(() => {
    vi.unstubAllEnvs();
});

async function startOn(runtime: string): Promise<void> {
    vi.stubEnv('NEXT_RUNTIME', runtime);
    const { register } = await import('~/instrumentation');
    await register();
}

async function breakOn(runtime: string): Promise<void> {
    vi.stubEnv('NEXT_RUNTIME', runtime);
    const { onRequestError } = await import('~/instrumentation');
    await onRequestError(
        new Error('gone'),
        { headers: {}, method: 'GET', path: '/profile' },
        {
            renderSource: 'react-server-components',
            revalidateReason: undefined,
            routePath: '/[locale]/profile',
            routerKind: 'App Router',
            routeType: 'render',
        },
    );
}

it('starts the reports first and passes on what breaks', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
    await startOn('nodejs');
    await breakOn('nodejs');

    expect(reports.startServerReports).toHaveBeenCalledExactlyOnceWith(DSN);
    expect(reports.startServerReports).toHaveBeenCalledBefore(
        checkImageLibrary,
    );
    expect(reports.startServerReports).toHaveBeenCalledBefore(startMail);
    expect(reports.reportRequestError).toHaveBeenCalledOnce();
});

it.each([
    ['nodejs', '', 1],
    ['edge', DSN, 0],
])(
    'reports nothing on %s with the address %j',
    async (runtime, dsn, checks) => {
        vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', dsn);
        await startOn(runtime);
        await breakOn(runtime);

        expect(reports.startServerReports).not.toHaveBeenCalled();
        expect(reports.reportRequestError).not.toHaveBeenCalled();
        expect(checkImageLibrary).toHaveBeenCalledTimes(checks);
        expect(startMail).toHaveBeenCalledTimes(checks);
        expect(endWithoutWaiting).toHaveBeenCalledTimes(checks);
        expect(startHousekeeping).toHaveBeenCalledTimes(checks);
    },
);
