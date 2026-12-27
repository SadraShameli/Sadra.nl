import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

import { mailSettings, senderOf, startMail } from '~/server/email/mail';

const state = vi.hoisted(() => ({
    asNobody: vi.fn((work: () => unknown) => work()),
    captureError: vi.fn<(error: unknown, context: unknown) => void>(),
    environment: {},
    info: vi.fn<(line: string) => void>(),
    keepSending:
        vi.fn<
            (
                sending: {
                    tell: (news: { isSerious: boolean; line: string }) => void;
                },
                onProblem: (error: unknown) => void,
            ) => Promise<void>
        >(),
}));

vi.mock('~/environment', () => ({ environment: state.environment }));
vi.mock('~/server/db', () => ({ db: {} }));
vi.mock('~/server/email/mail-sender', () => ({
    keepSending: state.keepSending,
}));
vi.mock('~/lib/observability/logger', () => ({
    captureError: state.captureError,
    logger: { info: state.info },
}));

vi.mock('~/lib/observability/serverReports', () => ({
    asNobody: state.asNobody,
}));

const LOCAL_INBOX = 'http://127.0.0.1:3202';

function setUp(
    site: string,
    settings: Readonly<Record<string, string | undefined>>,
): void {
    vi.stubEnv('NEXT_PUBLIC_SERVER_URL', site);
    Object.assign(state.environment, {
        EMAIL_FROM: undefined,
        LETTERMINT_PROJECT_TOKEN: 'lm_key',
        LETTERMINT_URL: undefined,
        NODE_ENV: 'production',
        ...settings,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    state.keepSending.mockResolvedValue();
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the sender', () => {
    it.each([
        [undefined, 'Sadra Shameli <noreply@sadra.nl>'],
        ['mail@example.org', 'Sadra Shameli <mail@example.org>'],
        ['Garden <mail@example.org>', 'Garden <mail@example.org>'],
    ])('for the setting %j is %j', (setting, sender) => {
        expect(senderOf(setting)).toBe(sender);
    });
});

describe('the settings for mail', () => {
    it('lead to Lettermint on the live site', () => {
        setUp('https://example.org', {});
        expect(mailSettings()?.url).toBe('https://api.lettermint.co/v1');
    });

    it.each([
        ['http://localhost:3200', 'production'],
        ['https://example.org', 'development'],
        ['https://example.org', 'test'],
    ])('send nothing real from %s in %s', (site, environment) => {
        setUp(site, { NODE_ENV: environment });
        expect(mailSettings()).toBeNull();

        setUp(site, { LETTERMINT_URL: LOCAL_INBOX, NODE_ENV: environment });
        expect(mailSettings()?.url).toBe(LOCAL_INBOX);
    });
});

describe('the start of the sending', () => {
    it('begins once and reports what needs somebody', () => {
        setUp('https://example.org', {});
        startMail();

        expect(state.asNobody).toHaveBeenCalledOnce();
        expect(state.keepSending).toHaveBeenCalledOnce();
        const [{ tell }, onProblem] = state.keepSending.mock.calls[0] ?? [
            { tell: () => undefined },
            () => undefined,
        ];
        tell({ isSerious: false, line: 'It waits.' });
        expect(state.info).toHaveBeenCalledWith('It waits.');
        expect(state.captureError).not.toHaveBeenCalled();

        tell({ isSerious: true, line: 'It is lost.' });
        const problem = new Error('no database');
        onProblem(problem);
        expect(state.captureError.mock.calls).toEqual([
            [
                new Error(
                    'It is lost. What waits is shown by the command "email list", its text by "email show".',
                ),
                { tag: 'email' },
            ],
            [problem, { tag: 'email' }],
        ]);
    });

    it.each([
        ['https://example.org', 1],
        ['http://localhost:3200', 0],
    ])('without a key on %s sends nothing', (site, reports) => {
        setUp(site, { LETTERMINT_PROJECT_TOKEN: undefined });
        startMail();

        expect(state.keepSending).not.toHaveBeenCalled();
        expect(state.captureError).toHaveBeenCalledTimes(reports);
    });
});
