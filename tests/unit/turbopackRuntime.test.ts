import path from 'node:path';
import { expect, it, vi } from 'vitest';

vi.mock('~/environment', () => ({}));

it('isolates PostCSS from source loaders during Turbopack builds', async () => {
    const { default: config } = await import('../../next.config.js');
    expect(config.experimental?.turbopackPluginRuntimeStrategy).toBe(
        'childProcesses',
    );
});

it('builds nothing of Sentry into a site without an address to report to', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', undefined);
    vi.resetModules();
    try {
        const { default: config } = await import('../../next.config.js');
        expect(config.env).toEqual({ NEXT_PUBLIC_SENTRY_DSN: '' });
    } finally {
        vi.unstubAllEnvs();
        vi.resetModules();
    }
});

it('never sends the query of a page address as referrer', async () => {
    const { default: config } = await import('../../next.config.js');
    const rules = await config.headers?.();
    const policies = rules
        ?.flatMap(({ headers }) => headers)
        .filter(({ key }) => key === 'Referrer-Policy');
    expect(policies).toEqual([
        { key: 'Referrer-Policy', value: 'strict-origin' },
    ]);
});

it('keeps optimised images beside the executable and all else out of the read-only AOT filesystem', async () => {
    vi.stubEnv('SITE_AOT', '1');
    vi.resetModules();
    try {
        const { default: config } = await import('../../next.config.js');
        expect(config.output).toBe('standalone');
        expect(config.cacheComponents).toBe(true);
        expect(config.cacheHandler).toBe(
            path.resolve('src/server/ImageCache.ts'),
        );
        expect(config.images?.customCacheHandler).toBe(true);
        expect(config.experimental?.isrFlushToDisk).toBe(false);
    } finally {
        vi.unstubAllEnvs();
        vi.resetModules();
    }
});

it('lets browsers keep the files of the public folder for a day', async () => {
    const { default: config } = await import('../../next.config.js');
    const rules = await config.headers?.();
    const rule = rules?.find(({ headers }) =>
        headers.some(({ key }) => key === 'Cache-Control'),
    );
    expect(rule?.source).toBe(
        String.raw`/:file([^/]+\.(?:ico|mp4|png|webp))`,
    );
    expect(rule?.headers).toEqual([
        {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=2592000',
        },
    ]);
});
