import { expect, type Page, test } from '@playwright/test';

const SESSION_COOKIE = /^(\S*session_token)=([^;\s]+)/mu;
const TEST_ADDRESS_COUNT = 254;

interface SessionCookie {
    readonly name: string;
    readonly value: string;
}

class MissingRootCredentialsError extends Error {
    constructor() {
        super(
            'Set E2E_ROOT_EMAIL and E2E_ROOT_PASSWORD to a root account on the database the app under test uses',
        );
        this.name = 'MissingRootCredentialsError';
    }
}

let workerSession: Promise<SessionCookie> | undefined;

export async function signInAsRoot(page: Page, baseURL: string): Promise<void> {
    workerSession ??= openSession(baseURL);
    const { name, value } = await workerSession;
    await page
        .context()
        .addCookies([{ httpOnly: true, name, url: baseURL, value }]);
}

async function openSession(baseURL: string): Promise<SessionCookie> {
    const email = process.env.E2E_ROOT_EMAIL;
    const password = process.env.E2E_ROOT_PASSWORD;
    if (email === undefined || password === undefined) {
        throw new MissingRootCredentialsError();
    }
    const response = await fetch(new URL('/api/auth/sign-in/email', baseURL), {
        body: JSON.stringify({ email, password }),
        headers: {
            'content-type': 'application/json',
            origin: baseURL,
            'x-real-ip': workerAddress(),
        },
        method: 'POST',
    });
    expect(response.status, 'the root account can log in').toBe(200);
    const [, name, value] =
        SESSION_COOKIE.exec(response.headers.getSetCookie().join('\n')) ?? [];
    if (name === undefined || value === undefined) {
        throw new Error('The login of the root account set no session cookie');
    }
    return { name, value };
}

function workerAddress(): string {
    const host = (test.info().workerIndex % TEST_ADDRESS_COUNT) + 1;
    return `192.0.2.${String(host)}`;
}
