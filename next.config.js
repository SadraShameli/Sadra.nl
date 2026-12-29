import { fileURLToPath } from 'node:url';

import { withSentryConfig } from '@sentry/nextjs/config';
import createNextIntlPlugin from 'next-intl/plugin';

import { developmentHosts } from './src/developmentHosts.js';
import './src/environment.js';

const isAotBuild = process.env.SITE_AOT === '1';
const isProduction = process.env.NODE_ENV === 'production';

// The build writes the site key into the pages, and allows Turnstile with it.
const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY ?? '';
const TURNSTILE =
    turnstileSiteKey === '' ? '' : ' https://challenges.cloudflare.com';

const SPOTIFY_PLAYER_SCRIPTS =
    "'unsafe-eval' https://open.spotify.com https://embed-cdn.spotifycdn.com";

// Cloudflare's proxy adds this script to the pages. Its address carries a version
// after `beacon.min.js`, which the exact path in Cloudflare's docs would not match.
const WEB_ANALYTICS = 'https://static.cloudflareinsights.com';

const ContentSecurityPolicy = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${SPOTIFY_PLAYER_SCRIPTS} ${WEB_ANALYTICS}${TURNSTILE}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://avatars.githubusercontent.com https://lh3.googleusercontent.com",
    "font-src 'self' data:",
    "media-src 'self' blob:",
    "connect-src 'self'",
    `frame-src 'self' https://open.spotify.com https://www.youtube.com${TURNSTILE}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
].join('; ');

const securityHeaders = [
    {
        key: isProduction
            ? 'Content-Security-Policy'
            : 'Content-Security-Policy-Report-Only',
        value: ContentSecurityPolicy,
    },
    {
        key: 'Strict-Transport-Security',
        value: 'max-age=63072000; includeSubDomains; preload',
    },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin' },
    {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=(), payment=()',
    },
];

/**
@type {import("next").NextConfig}
*/
const config = {
    ...(isAotBuild && {
        cacheHandler: fileURLToPath(
            new URL('src/server/ImageCache.ts', import.meta.url),
        ),
        output: 'standalone',
    }),
    ...(!isProduction && {
        allowedDevOrigins: developmentHosts(),
        logging: { browserToTerminal: true },
    }),
    cacheComponents: true,
    experimental: {
        devMemoryThresholdRestart: false,
        exposeTestingApiInProductionBuild:
            process.env.EXPOSE_TESTING_API === '1',
        ...(isAotBuild && { isrFlushToDisk: false }),
        optimizePackageImports: ['framer-motion'],
        staleTimes: { static: 30 },
        turbopackCjsScopeHoisting: true,
        turbopackCjsTreeShaking: true,
        turbopackCrossModuleConstants: true,
        turbopackPluginRuntimeStrategy: 'childProcesses',
        turbopackRustReactCompiler: true,
    },
    async headers() {
        return [
            { headers: securityHeaders, source: '/:path*' },
            {
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'public, max-age=86400, stale-while-revalidate=2592000',
                    },
                ],
                source: '/:file([^/]+\\.(?:ico|mp4|png|webp))',
            },
        ];
    },
    images: {
        customCacheHandler: isAotBuild,
        formats: ['image/avif', 'image/webp'],
    },
    partialPrefetching: true,
    poweredByHeader: false,
    reactCompiler: true,
    typedRoutes: true,
};

const reportsTo = process.env.NEXT_PUBLIC_SENTRY_DSN ?? '';

const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

const nextConfig = withNextIntl({
    ...config,
    env: {
        NEXT_PUBLIC_SENTRY_DSN: reportsTo,
        TURNSTILE_SITE_KEY: turnstileSiteKey,
    },
});

export default reportsTo === ''
    ? nextConfig
    : withSentryConfig(nextConfig, {
          buildTimeInstrumentation: false,
          release: { inject: false, setCommits: false },
          sourcemaps: { delete: true },
          telemetry: false,
      });
