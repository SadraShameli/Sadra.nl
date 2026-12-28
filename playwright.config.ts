import { defineConfig, devices } from '@playwright/test';

import {
    addressAt,
    BROKEN_SITE_PORT,
    BROKEN_SITE_SECRET,
    BUILD_SETTINGS,
    NO_DATABASE,
    SITE_DATABASE_URL,
    SITE_PORT,
    SITE_PROGRAM,
} from './tests/e2e/support/testSites';

const HOMEPAGE_TESTS = '**/homepageAudits.spec.ts';
const KEYBOARD_TESTS = '**/keyboard.spec.ts';
const LONGEST_RUN_MS = 300_000;
const LONGEST_TEST_MS = 120_000;
const PRIVATE_TESTS = /@private\b/u;
const REPORT_TESTS = '**/reports.spec.ts';
const SHARED_LOGIN_TESTS = '**/endedSession.spec.ts';
const TESTS_ELSEWHERE = [
    HOMEPAGE_TESTS,
    KEYBOARD_TESTS,
    REPORT_TESTS,
    SHARED_LOGIN_TESTS,
];

const baseURL = addressAt(SITE_PORT);

const config = defineConfig({
    forbidOnly: true,
    fullyParallel: true,
    globalSetup: [
        './tests/e2e/support/receiveReports.ts',
        './tests/e2e/support/makeSiteDatabase.ts',
    ],
    globalTimeout: LONGEST_RUN_MS,
    metadata: { buildSettings: BUILD_SETTINGS },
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
        {
            name: 'homepage',
            testMatch: HOMEPAGE_TESTS,
            timeout: LONGEST_TEST_MS,
        },
        {
            fullyParallel: false,
            name: 'shared-login',
            testMatch: SHARED_LOGIN_TESTS,
            workers: 1,
        },
        {
            fullyParallel: false,
            name: 'reports',
            testMatch: REPORT_TESTS,
            use: { trace: 'off' },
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
    webServer: [
        siteOn(SITE_PORT, { DATABASE_URL: SITE_DATABASE_URL }),
        siteOn(BROKEN_SITE_PORT, {
            AUTH_SECRET: BROKEN_SITE_SECRET,
            DATABASE_URL: NO_DATABASE,
        }),
    ],
});

export default config;

function siteOn(
    port: number,
    settings: Readonly<Record<'DATABASE_URL', string>> &
        Readonly<Record<string, string>>,
) {
    return {
        command: 'bun run start',
        env: {
            HOSTNAME: 'localhost',
            LETTERMINT_PROJECT_TOKEN: '',
            NODE_ENV: 'production',
            PORT: String(port),
            SITE_PROGRAM,
            ...settings,
        },
        reuseExistingServer: false,
        url: `${addressAt(port)}/robots.txt`,
    };
}
