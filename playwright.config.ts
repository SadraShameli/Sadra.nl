import { defineConfig, devices } from '@playwright/test';
import { createHash } from 'node:crypto';

const FIRST_PORT = 20_000;
const PORT_COUNT = 10_000;
const SHARED_LOGIN_TESTS = '**/endedSession.spec.ts';

const checkout = createHash('sha256')
    .update(new URL('.', import.meta.url).pathname)
    .digest();
const port = FIRST_PORT + (checkout.readUInt32BE() % PORT_COUNT);
const baseURL = `http://localhost:${String(port)}`;

const config = defineConfig({
    forbidOnly: true,
    fullyParallel: true,
    projects: [
        {
            name: 'chromium',
            testIgnore: SHARED_LOGIN_TESTS,
            use: { ...devices['Desktop Chrome'] },
        },
        {
            fullyParallel: false,
            name: 'shared login',
            testMatch: SHARED_LOGIN_TESTS,
            use: { ...devices['Desktop Chrome'] },
            workers: 1,
        },
    ],
    reporter: 'list',
    retries: 0,
    testDir: './tests/e2e',
    use: {
        baseURL,
        screenshot: 'only-on-failure',
        timezoneId: 'Europe/Amsterdam',
        trace: 'retain-on-failure',
    },
    webServer: {
        command: 'bun run start',
        env: {
            HOSTNAME: '0.0.0.0',
            NODE_ENV: 'production',
            PORT: String(port),
            SENTRY_DSN: '',
        },
        reuseExistingServer: false,
        url: baseURL,
    },
});

export default config;
