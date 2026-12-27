import {
    type BrowserContext,
    expect,
    type Page,
    test as base,
    webkit,
} from '@playwright/test';

import { routes } from '~/lib/site/routes';

import { PROBE_ACCOUNT } from './support/accounts';

const { email: EMAIL, password: PASSWORD } = PROBE_ACCOUNT;
const GONE_WITHIN_MS = 1500;
const UNSAVED = 'Typed, not saved';

const test = base.extend<{ readonly origin: string }>({
    origin: async ({ baseURL }, use) => {
        if (baseURL === undefined) throw new TypeError('Expected a base URL');
        await use(baseURL);
    },
});

test.use({ trace: 'off' });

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

async function returnToWindow(page: Page): Promise<void> {
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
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
    origin,
    page,
}) => {
    await openAccount(page, origin);
    await page.locator('a[href="/profile/lifting"]').first().click();
    await page.waitForURL('**/profile/lifting');
    await endSessions(page, origin);
    await page.evaluate(() => history.back());
    await expectNothingPrivate(page);
});

test('Back from the public site shows nothing private', async ({
    origin,
    page,
}) => {
    await openAccount(page, origin);
    await endSessions(page, origin);
    await page.getByRole('link', { name: 'View site' }).click();
    await page.waitForURL(`${origin}/`);
    await page.evaluate(() => history.back());
    await expectNothingPrivate(page);
});

test('an open window shows nothing private once a person returns to it', async ({
    origin,
    page,
}) => {
    await openAccount(page, origin);
    await endSessions(page, origin);
    await returnToWindow(page);
    await expectNothingPrivate(page);
});

test('text that was not saved stays while a person logs in again', async ({
    origin,
    page,
}) => {
    await login(page.context(), origin);
    await page.goto(routes.profile.tradingPlans);
    await page.locator('tbody').getByRole('link').first().click();
    const name = page.locator('input[name="name"]');
    await name.fill(UNSAVED);
    await endSessions(page, origin);
    await returnToWindow(page);
    const message = page.getByRole('alertdialog', {
        name: 'Your login has ended',
    });
    await expect(message).toBeVisible();
    await expect(name).toBeHidden();
    await expect(name).toHaveValue(UNSAVED);
    await login(page.context(), origin);
    await returnToWindow(page);
    await expect(message).toHaveCount(0);
    await expect(name).toBeVisible();
    await expect(name).toHaveValue(UNSAVED);
});

test('Back shows nothing private in WebKit after logging out', async ({
    origin,
}) => {
    const browser = await webkit.launch();
    try {
        const page = await browser.newPage();
        await openAccount(page, origin);
        await page.getByRole('button', { name: /^Account menu for/u }).click();
        await page.getByRole('menuitem', { name: 'Log out' }).click();
        await page.waitForURL(`${origin}/`);
        await page.evaluate(() => history.back());
        await expectNothingPrivate(page);
    } finally {
        await browser.close();
    }
});
