import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { POST } from '~/app/monitoring/route';

const getSession = vi.hoisted(() =>
    vi.fn<(question: { headers: Headers; query: object }) => unknown>(),
);
const passOn = vi.hoisted(() =>
    vi.fn<(report: Request) => Promise<Response>>(),
);

vi.mock('~/lib/auth/server', () => ({ auth: { api: { getSession } } }));
vi.mock('@sentry/nextjs', () => ({
    getClient: () => undefined,
    handleTunnelRequestIfMatched: passOn,
}));

const DSN = 'https://invented@errors.example.test/1';
const VISITOR = '192.0.2.7';
const SITE = 'https://site.example.test';
const BROKEN = {
    exception: {
        values: [
            {
                stacktrace: {
                    frames: [{ filename: `${SITE}/_next/static/chunks/a1.js` }],
                },
                type: 'TypeError',
            },
        ],
    },
};

function report(type: string, said: object): Request {
    const body = [{ dsn: DSN }, { type }, said]
        .map((line) => JSON.stringify(line))
        .join('\n');
    return new Request(`${SITE}/monitoring`, {
        body,
        headers: {
            'content-length': String(body.length),
            cookie: 'invented=session',
            host: new URL(SITE).host,
            origin: SITE,
            'x-forwarded-for': VISITOR,
        },
        method: 'POST',
    });
}

async function reportedPerson(): Promise<unknown> {
    const sent = await passOn.mock.calls[0]?.[0].text();
    return JSON.parse(sent?.split('\n').at(2) ?? '{}');
}

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
    getSession.mockReset();
    passOn.mockReset().mockResolvedValue(new Response('{}'));
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

it.each([
    [
        'the account of the login',
        () => Promise.resolve({ user: { email: 'a@b.test', id: 'mina' } }),
        'mina',
        { id: 'mina', ip_address: VISITOR },
    ],
    [
        'nobody when somebody else is logged in by now',
        () => Promise.resolve({ user: { email: 'a@b.test', id: 'mina' } }),
        'omid',
        { ip_address: VISITOR },
    ],
    [
        'nobody without one',
        () => Promise.resolve(null),
        'omid',
        { ip_address: VISITOR },
    ],
    [
        'nobody while the database is away',
        () => Promise.reject(new Error('away')),
        'omid',
        { ip_address: VISITOR },
    ],
])(
    'names %s, and never extends the login',
    async (_name, session, owner, user) => {
        getSession.mockImplementation(session);
        const { status } = await POST(
            report('event', { ...BROKEN, user: { id: owner } }),
        );

        expect(status).toBe(200);
        const person = await reportedPerson();
        expect(person).toMatchObject({ user });
        expect(JSON.stringify(person)).not.toMatch(/omid|a@b/u);
        const [question] = getSession.mock.calls[0] ?? [];
        expect(question?.headers.get('cookie')).toBe('invented=session');
        expect(question?.query).toEqual({ disableRefresh: true });
    },
);

it('sends the report without a name when the database takes too long', async () => {
    vi.useFakeTimers();
    getSession.mockReturnValue(new Promise(() => undefined));
    const answer = POST(report('event', BROKEN));
    await vi.waitFor(() => {
        expect(getSession).toHaveBeenCalledOnce();
    });
    await vi.advanceTimersByTimeAsync(1000);

    expect((await answer).status).toBe(200);
    expect(await reportedPerson()).toMatchObject({
        user: { ip_address: VISITOR },
    });
});

it('asks nothing of the database for the times of a page', async () => {
    await POST(report('span', { items: [] }));

    expect(passOn).toHaveBeenCalledOnce();
    expect(getSession).not.toHaveBeenCalled();
});
