import { defineConfig, devices } from '@playwright/test';
import { createHash } from 'node:crypto';

const FIRST_PORT = 20_000;
const HOMEPAGE_TESTS = '**/homepageAudits.spec.ts';
const KEYBOARD_TESTS = '**/keyboard.spec.ts';
const LONGEST_RUN_MS = 300_000;
const LONGEST_TEST_MS = 120_000;
const PORT_COUNT = 10_000;
const PRIVATE_TESTS = /@private\b/u;
const SHARED_LOGIN_TESTS = '**/endedSession.spec.ts';
const TESTS_ELSEWHERE = [HOMEPAGE_TESTS, KEYBOARD_TESTS, SHARED_LOGIN_TESTS];

const checkout = createHash('sha256')
    .update(new URL('.', import.meta.url).pathname)
    .digest();
const port = FIRST_PORT + (checkout.readUInt32BE() % PORT_COUNT);
const baseURL = `http://localhost:${String(port)}`;

const config = defineConfig({
    forbidOnly: true,
    fullyParallel: true,
    globalTimeout: LONGEST_RUN_MS,
    projects: [
        {
            grepInvert: PRIVATE_TESTS,
            name: 'public',
            testIgnore: TESTS_ELSEWHERE,
            timeout: LONGEST_TEST_MS,
        },
        {
            grep: PRIVATE_TESTS,
            name: 'private',
            testIgnore: TESTS_ELSEWHERE,
            timeout: LONGEST_TEST_MS,
            use: { trace: 'off' },
        },
        {
            grepInvert: PRIVATE_TESTS,
            name: 'keyboard',
            testMatch: KEYBOARD_TESTS,
            timeout: LONGEST_TEST_MS,
        },
        {
            grep: PRIVATE_TESTS,
            name: 'keyboard-private',
            testMatch: KEYBOARD_TESTS,
            timeout: LONGEST_TEST_MS,
        },
        { name: 'homepage', testMatch: HOMEPAGE_TESTS },
        {
            fullyParallel: false,
            name: 'shared-login',
            testMatch: SHARED_LOGIN_TESTS,
            workers: 1,
        },
    ],
    reporter: 'list',
    retries: 0,
    testDir: './tests/e2e',
    use: {
        ...devices['Desktop Chrome'],
        baseURL,
        screenshot: 'only-on-failure',
        timezoneId: 'Europe/Amsterdam',
        trace: 'retain-on-failure',
    },
    webServer: {
        command: 'bun run start',
        env: {
            HOSTNAME: 'localhost',
            NODE_ENV: 'production',
            PORT: String(port),
            SENTRY_DSN: '',
            SITE_PROGRAM: './.next/site-e2e',
        },
        reuseExistingServer: false,
        url: baseURL,
    },
});

export default config;
