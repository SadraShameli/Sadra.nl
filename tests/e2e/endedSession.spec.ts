import {
    type BrowserContext,
    expect,
    type Page,
    test,
    webkit,
} from '@playwright/test';

const EMAIL = process.env.E2E_PROBE_EMAIL ?? '';
const PASSWORD = process.env.E2E_PROBE_PASSWORD ?? '';
const GONE_WITHIN_MS = 1500;

test.describe.configure({ mode: 'serial' });
test.skip(
    EMAIL === '' || PASSWORD === '',
    'Requires a probe account on a local test database',
);

async function login(context: BrowserContext, origin: string): Promise<void> {
    await expect(async () => {
        const answer = await context.request.post(
            `${origin}/api/auth/sign-in/email`,
            {
                data: { email: EMAIL, password: PASSWORD },
                headers: { origin },
            },
        );
        expect(answer.status()).toBe(200);
    }).toPass({ intervals: [3300], timeout: 10_000 });
}

async function openAccount(page: Page, origin: string): Promise<void> {
    await login(page.context(), origin);
    await page.goto(`${origin}/profile/account`);
    await expect(page.getByText(EMAIL).first()).toBeVisible();
}

async function endSessions(page: Page, origin: string): Promise<void> {
    const cookies = await page.context().cookies();
    const cookie = cookies.find(({ name }) => name.includes('session_token'));
    const [token] = decodeURIComponent(cookie?.value ?? '').split('.');
    const other = await page.context().browser()?.newContext();
    if (other === undefined) throw new Error('Expected a second browser');
    await login(other, origin);
    const answer = await other.request.post(
        `${origin}/api/auth/revoke-session`,
        { data: { token }, headers: { origin } },
    );
    expect(answer.status()).toBe(200);
    await other.close();
}

async function expectNothingPrivate(page: Page): Promise<void> {
    await expect(page.getByText(EMAIL)).toHaveCount(0, {
        timeout: GONE_WITHIN_MS,
    });
    await expect(page).toHaveURL(/\/login/u);
}

test('Back shows nothing private once the session was ended elsewhere', async ({
    baseURL = '',
    page,
}) => {
    await openAccount(page, baseURL);
    await page.locator('a[href="/profile/lifting"]').first().click();
    await page.waitForURL('**/profile/lifting');
    await endSessions(page, baseURL);
    await page.evaluate(() => history.back());
    await expectNothingPrivate(page);
});

test('Back from the public site shows nothing private', async ({
    baseURL = '',
    page,
}) => {
    await openAccount(page, baseURL);
    await endSessions(page, baseURL);
    await page.getByRole('link', { name: 'View site' }).click();
    await page.waitForURL(`${baseURL}/`);
    await page.evaluate(() => history.back());
    await expectNothingPrivate(page);
});

test('an open window shows nothing private once a person returns to it', async ({
    baseURL = '',
    page,
}) => {
    await openAccount(page, baseURL);
    await endSessions(page, baseURL);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expectNothingPrivate(page);
});

test('Back shows nothing private in WebKit after logging out', async ({
    baseURL = '',
}) => {
    const browser = await webkit.launch();
    try {
        const page = await browser.newPage();
        await openAccount(page, baseURL);
        await page.getByRole('button', { name: /^Account menu for/u }).click();
        await page.getByRole('menuitem', { name: 'Log out' }).click();
        await page.waitForURL(`${baseURL}/`);
        await page.evaluate(() => history.back());
        await expectNothingPrivate(page);
    } finally {
        await browser.close();
    }
});
