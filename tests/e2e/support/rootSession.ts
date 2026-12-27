import { type BrowserContextOptions, expect, test } from '@playwright/test';

const UNTIL_THE_BROWSER_CLOSES = -1;
const SESSION_COOKIE = /^(\S*session_token)=([^;\s]+)/mu;
const TEST_ADDRESS_COUNT = 254;

export const PRIVATE = { tag: '@private' } as const;

type StorageState = Exclude<
    BrowserContextOptions['storageState'],
    string | undefined
>;

interface RootWorker {
    readonly rootSession: null | SessionCookie;
    readonly testNetwork: string;
}

interface SessionCookie {
    readonly name: string;
    readonly value: string;
}

interface Visitor {
    readonly address: string;
    readonly baseURL: string;
}

export const rootTest = test.extend<object, RootWorker>({
    rootSession: [
        async ({ testNetwork }, use, { project, workerIndex }) => {
            const { E2E_ROOT_EMAIL: email, E2E_ROOT_PASSWORD: password } =
                process.env;
            const { baseURL } = project.use;
            if (!email && !password) {
                await use(null);
                return;
            }
            if (!email || !password)
                throw new TypeError(
                    'Expected both E2E_ROOT_EMAIL and E2E_ROOT_PASSWORD',
                );
            if (baseURL === undefined)
                throw new TypeError('Expected a base URL');
            const host = (workerIndex % TEST_ADDRESS_COUNT) + 1;
            const visitor = {
                address: `${testNetwork}.${String(host)}`,
                baseURL,
            };
            const session = await logIn(visitor, { email, password });
            await use(session);
            await logOut(visitor, session);
        },
        { scope: 'worker' },
    ],
    storageState: async ({ baseURL, rootSession }, use, testInfo) => {
        expect(testInfo.tags, 'the tag of a private test').toContain(
            PRIVATE.tag,
        );
        testInfo.skip(
            rootSession === null,
            'Requires a root account in E2E_ROOT_EMAIL and E2E_ROOT_PASSWORD',
        );
        if (rootSession === null || baseURL === undefined)
            throw new TypeError('Expected a session and a base URL');
        await use(stateOf(rootSession, baseURL));
    },
    testNetwork: ['192.0.2', { option: true, scope: 'worker' }],
});

async function askAuth(
    path: string,
    { address, baseURL }: Visitor,
    body: Readonly<Record<string, string>>,
    headers: Readonly<Record<string, string>> = {},
): Promise<Response> {
    return fetch(new URL(`/api/auth/${path}`, baseURL), {
        body: JSON.stringify(body),
        headers: {
            ...headers,
            'content-type': 'application/json',
            origin: baseURL,
            'x-real-ip': address,
        },
        method: 'POST',
    });
}

async function logIn(
    visitor: Visitor,
    account: Readonly<Record<'email' | 'password', string>>,
): Promise<SessionCookie> {
    const response = await askAuth('sign-in/email', visitor, account);
    expect(response.status, 'the root account can log in').toBe(200);
    const [, name, value] =
        SESSION_COOKIE.exec(response.headers.getSetCookie().join('\n')) ?? [];
    if (name === undefined || value === undefined)
        throw new Error('The login of the root account set no session cookie');
    return { name, value };
}

async function logOut(
    visitor: Visitor,
    { name, value }: SessionCookie,
): Promise<void> {
    const response = await askAuth(
        'sign-out',
        visitor,
        {},
        { cookie: `${name}=${value}` },
    );
    expect(response.status, 'the root account can log out').toBe(200);
}

function stateOf(session: SessionCookie, baseURL: string): StorageState {
    return {
        cookies: [
            {
                ...session,
                domain: new URL(baseURL).hostname,
                expires: UNTIL_THE_BROWSER_CLOSES,
                httpOnly: true,
                path: '/',
                sameSite: 'Lax',
                secure: false,
            },
        ],
        origins: [],
    };
}
