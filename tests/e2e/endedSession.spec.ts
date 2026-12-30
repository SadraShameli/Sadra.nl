import {
    type BrowserContext,
    expect,
    type Page,
    test as base,
    webkit,
} from '@playwright/test';
import { z } from 'zod';

import { Locale } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { routes } from '~/lib/site/routes';

import { PROBE_ACCOUNT, ROOT_ACCOUNT } from './support/accounts';
import { settle } from './support/sitePages';

const { email: EMAIL, name: NAME, password: PASSWORD } = PROBE_ACCOUNT;
const GONE_WITHIN_MS = 1500;
const ONLY_HTTPS = 'upgrade-insecure-requests';
const POLICY = 'content-security-policy';
const TEST_NETWORK = '203.0.113';
const UNSAVED = 'Typed, not saved';

const sessionSchema = z.object({ user: z.object({ name: z.string() }) });

let logins = 0;

const test = base.extend<{ readonly origin: string }>({
    origin: async ({ baseURL }, use) => {
        if (baseURL === undefined) throw new TypeError('Expected a base URL');
        await use(baseURL);
    },
});

test.use({ trace: 'off' });

async function login(
    context: BrowserContext,
    origin: string,
    { email, password } = PROBE_ACCOUNT,
): Promise<void> {
    logins++;
    const answer = await context.request.post(
        `${origin}/api/auth/sign-in/email`,
        {
            data: { email, password },
            headers: {
                origin,
                'x-forwarded-for': `${TEST_NETWORK}.${String(logins)}`,
            },
        },
    );
    expect(answer.status()).toBe(200);
}

async function allowPlainAddress(page: Page): Promise<void> {
    await page.route('**/*', async (route) => {
        if (route.request().resourceType() !== 'document') {
            await route.fallback();
            return;
        }
        const response = await route.fetch({ maxRedirects: 0 });
        if (response.headers().location !== undefined) {
            await route.continue();
            return;
        }
        const { [POLICY]: policy = '', ...headers } = response.headers();
        await route.fulfill({
            headers: { ...headers, [POLICY]: policy.replace(ONLY_HTTPS, '') },
            response,
        });
    });
}

async function nameOf(
    context: BrowserContext,
    origin: string,
): Promise<string> {
    const answer = await context.request.get(`${origin}/api/auth/get-session`);
    return sessionSchema.parse(await answer.json()).user.name;
}

async function openAccount(page: Page, origin: string): Promise<void> {
    await login(page.context(), origin);
    await page.goto(`${origin}/profile/account`);
    await settle(page);
    const email = page.locator('main input[autocomplete="email"]');
    await expect(email).toBeVisible();
    await expect(email).toHaveValue(EMAIL);
    await expect(page.locator('[data-sidebar="footer"]')).not.toContainText(
        EMAIL,
    );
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
    await expect(page.locator(`input[value="${EMAIL}"]`)).toHaveCount(0, {
        timeout: GONE_WITHIN_MS,
    });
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

test('an older tab changes nothing once somebody else has logged in', async ({
    browser,
    origin,
    page,
}) => {
    await openAccount(page, origin);
    await login(page.context(), origin, ROOT_ACCOUNT);
    const name = page.getByRole('textbox', { name: 'Display name' });
    await name.fill(UNSAVED);
    const answer = page.waitForResponse(
        (response) =>
            response.request().method() === 'POST' && response.status() === 401,
    );
    await page
        .locator('form', { has: name })
        .getByRole('button', { exact: true, name: 'Save' })
        .click();
    await answer;
    await expect(page.locator(`input[value="${EMAIL}"]`)).toHaveCount(0);
    await expect(page.getByText(EMAIL)).toHaveCount(0);
    expect(await nameOf(page.context(), origin)).toBe(ROOT_ACCOUNT.name);
    const probe = await browser.newContext();
    try {
        await login(probe, origin);
        expect(await nameOf(probe, origin)).toBe(NAME);
    } finally {
        await probe.close();
    }
});

test('a person logs in and out in Dutch', async ({ origin, page }) => {
    const overview = `${origin}${localizedPath(routes.profile.index, Locale.Dutch)}`;
    await page.goto(overview);
    await page.waitForURL(/\/nl\/inloggen/u);
    await settle(page);
    await page.locator('input[name="email"]').fill(EMAIL);
    await page.locator('input[name="password"]').fill(PASSWORD);
    await page.getByRole('button', { exact: true, name: 'Inloggen' }).click();
    await page.waitForURL(overview);
    await settle(page);
    await page.getByRole('button', { name: /^Accountmenu van/u }).click();
    await page.getByRole('menuitem', { name: 'Uitloggen' }).click();
    await page.waitForURL(`${origin}/nl`);
});

test('Back shows nothing private in WebKit after logging out', async ({
    origin,
}) => {
    const browser = await webkit.launch();
    try {
        const page = await browser.newPage();
        await allowPlainAddress(page);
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
