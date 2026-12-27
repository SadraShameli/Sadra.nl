import {
    type APIRequestContext,
    expect,
    type Page,
    test,
} from '@playwright/test';
import { makeSignature } from 'better-auth/crypto';
import { z } from 'zod';

import { routes, withQuery } from '~/lib/site/routes';

import { PRIVATE, rootTest } from './support/rootSession';
import {
    addressAt,
    BROKEN_SITE_PORT,
    BROKEN_SITE_SECRET,
    RELEASE,
    REPORTS_PORT,
    SITE_PORT,
} from './support/testSites';

const BROKEN_SITE = addressAt(BROKEN_SITE_PORT);
const RECEIVER = `http://127.0.0.1:${String(REPORTS_PORT)}`;
const SENTRY_IN_BROWSER = 'sentry.javascript';
const SESSION_COOKIE = `sadranl-${String(SITE_PORT)}.session_token`;
const VISITOR = '192.0.2.44';
const PLANTED = {
    email: 'noor.voorbeeld@example.test',
    forged: '198.51.100.9',
    name: 'Noor van Voorbeeld',
    search: 'invented-search',
    session: 'inventedsession0123456789',
    token: 'inventedKey0123456789abcdef',
} as const;

const errorSchema = z.looseObject({
    exception: z.object({
        values: z.array(z.looseObject({ type: z.string() })),
    }),
    release: z.string().optional(),
    tags: z.record(z.string(), z.union([z.number(), z.string()])).optional(),
    user: z.record(z.string(), z.string()).optional(),
});
const sentSchema = z.array(
    z.object({ items: z.array(z.looseObject({})), text: z.string() }),
);
const sessionSchema = z.object({ user: z.object({ id: z.string() }) });

type SentError = z.infer<typeof errorSchema>;

const forwarded = {
    'x-forwarded-for': `${PLANTED.forged}, ${VISITOR}`,
} as const;

async function errorWith(
    isWanted: (error: SentError) => boolean,
): Promise<SentError> {
    let found: SentError | undefined;
    await expect(async () => {
        const errors = (await received())
            .flatMap(({ items }) => items)
            .filter((item) => 'exception' in item)
            .map((item) => errorSchema.parse(item));
        found = errors.find(
            (error) => error.user?.ip_address === VISITOR && isWanted(error),
        );
        expect(found).toBeDefined();
    }).toPass({ timeout: 10_000 });
    if (found === undefined) throw new Error('No such report has arrived.');
    return found;
}

async function memberId(request: APIRequestContext): Promise<string> {
    const answer = await request.get('/api/auth/get-session');
    return sessionSchema.parse(await answer.json()).user.id;
}

async function received(): Promise<z.infer<typeof sentSchema>> {
    const answer = await fetch(RECEIVER);
    return sentSchema.parse(await answer.json());
}

async function sentryListens(page: Page): Promise<void> {
    await page.waitForFunction(() => '__sentry_original__' in setTimeout);
}

async function sessionValue(): Promise<string> {
    const signature = await makeSignature(PLANTED.session, BROKEN_SITE_SECRET);
    return encodeURIComponent(`${PLANTED.session}.${signature}`);
}

async function throwIn(page: Page, name: string): Promise<void> {
    await page.evaluate(
        ([kind, words]) => {
            setTimeout(() => {
                throw Object.assign(new RangeError(words), { name: kind });
            }, 0);
        },
        [name, `No page for ${PLANTED.name} at ${PLANTED.email}`],
    );
}

test.describe('a site that has lost its database', () => {
    test.use({ baseURL: BROKEN_SITE, extraHTTPHeaders: forwarded });

    test('reports what it answers itself', async ({ request }) => {
        const answer = await request.get(
            `/api/health?ref=${PLANTED.search}&token=${PLANTED.token}`,
        );
        expect(answer.status()).toBe(503);

        expect(
            await errorWith(({ tags }) => tags?.tag === 'health.db'),
        ).toMatchObject({
            release: RELEASE,
            tags: { program: 'web' },
            user: { ip_address: VISITOR },
        });
    });

    test('reports a session that cannot be read', async ({ request }) => {
        const answer = await request.get(
            '/api/trpc/user.notification.getMyPrefs',
            {
                headers: {
                    cookie: `${SESSION_COOKIE}=${await sessionValue()}`,
                },
            },
        );
        expect(answer.status()).toBe(500);

        const { release } = await errorWith(
            ({ tags }) => tags?.tag === 'auth',
        );
        expect(release).toBe(RELEASE);
    });

    test('shows the number that the report of a broken page has', async ({
        context,
        page,
    }) => {
        await context.addCookies([
            {
                name: SESSION_COOKIE,
                url: BROKEN_SITE,
                value: await sessionValue(),
            },
        ]);
        await page.goto(withQuery(routes.profile.index, PLANTED));
        const text = page.getByText('Error number:').first();
        await expect(text).toBeVisible();
        const [number = ''] = /\S+$/u.exec((await text.textContent()) ?? '') ?? [];

        const { release, tags } = await errorWith(
            (error) => error.tags?.request === number,
        );
        expect(release).toBe(RELEASE);
        expect(tags?.door).toContain('[locale]');
    });
});

test.describe('the browser of a visitor', () => {
    test.use({ extraHTTPHeaders: forwarded });

    test('reports an error, and loads Sentry only after the page', async ({
        page,
    }) => {
        const early: string[] = [];
        let hasLoaded = false;
        page.on('load', () => {
            hasLoaded = true;
        });
        page.on('response', async (response) => {
            const isEarly = !hasLoaded;
            if (!response.url().includes('/_next/static/')) return;
            const code = await response.text();
            if (isEarly && code.includes(SENTRY_IN_BROWSER))
                early.push(response.url());
        });
        await page.goto(withQuery(routes.contact, PLANTED));
        await sentryListens(page);
        await throwIn(page, 'VisitorError');

        const error = await errorWith(({ exception }) =>
            exception.values.some(({ type }) => type === 'VisitorError'),
        );
        expect(error).toMatchObject({
            release: RELEASE,
            tags: { door: routes.contact, program: 'browser' },
        });
        expect(error.user).toEqual({ ip_address: VISITOR });
        expect(early).toEqual([]);
    });
});

rootTest(
    'the browser of somebody who is logged in reports the account ID',
    PRIVATE,
    async ({ page }) => {
        await page.setExtraHTTPHeaders(forwarded);
        const id = await memberId(page.request);
        await page.goto(routes.profile.index);
        await sentryListens(page);
        await throwIn(page, 'MemberError');

        const { user } = await errorWith(({ exception }) =>
            exception.values.some(({ type }) => type === 'MemberError'),
        );
        expect(user).toEqual({ id, ip_address: VISITOR });
    },
);

test('no report holds what was planted', async () => {
    const text = (await received()).map((sent) => sent.text).join('\n');

    expect(text).toContain(RELEASE);
    for (const secret of Object.values(PLANTED)) {
        expect(text).not.toContain(secret);
    }
});
