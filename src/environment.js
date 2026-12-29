import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

const SENDER = /^[^<>\r\n]+ <[^\s<>@]+@[^\s<>@]+>$/u;

export const environment = createEnv({
    client: {
        NEXT_PUBLIC_SENTRY_DSN: z.url().optional(),
        NEXT_PUBLIC_SERVER_URL: z.url(),
    },

    emptyStringAsUndefined: true,

    runtimeEnv: {
        AUTH_GITHUB_ID: process.env.AUTH_GITHUB_ID,
        AUTH_GITHUB_SECRET: process.env.AUTH_GITHUB_SECRET,
        AUTH_GOOGLE_ID: process.env.AUTH_GOOGLE_ID,
        AUTH_GOOGLE_SECRET: process.env.AUTH_GOOGLE_SECRET,
        AUTH_SECRET: process.env.AUTH_SECRET,
        DATABASE_URL: process.env.DATABASE_URL,
        EMAIL_FROM: process.env.EMAIL_FROM,
        LETTERMINT_PROJECT_TOKEN: process.env.LETTERMINT_PROJECT_TOKEN,
        LETTERMINT_URL: process.env.LETTERMINT_URL,
        LOG_LEVEL: process.env.LOG_LEVEL,
        NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
        NEXT_PUBLIC_SERVER_URL: process.env.NEXT_PUBLIC_SERVER_URL,
        NODE_ENV: process.env.NODE_ENV,
        TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
        TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY,
    },

    server: {
        AUTH_GITHUB_ID: z.string().min(1).optional(),
        AUTH_GITHUB_SECRET: z.string().min(1).optional(),
        AUTH_GOOGLE_ID: z.string().min(1).optional(),
        AUTH_GOOGLE_SECRET: z.string().min(1).optional(),
        AUTH_SECRET: z.string().min(32),
        DATABASE_URL: z.url(),
        EMAIL_FROM: z.union([z.email(), z.string().regex(SENDER)]).optional(),
        LETTERMINT_PROJECT_TOKEN: z.string().min(1).optional(),
        LETTERMINT_URL: z.url().optional(),
        LOG_LEVEL: z
            .enum(['debug', 'error', 'fatal', 'info', 'trace', 'warn'])
            .optional(),
        NODE_ENV: z
            .enum(['development', 'test', 'production'])
            .default('development'),
        TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
        TURNSTILE_SITE_KEY: z.string().min(1).optional(),
    },
    createFinalSchema: (shape) =>
        z
            .object(shape)
            .refine(
                (values) =>
                    (values.TURNSTILE_SITE_KEY === undefined) ===
                    (values.TURNSTILE_SECRET_KEY === undefined),
                {
                    error: 'Set both Turnstile keys or neither. The build takes the site key, so build again after a change.',
                    path: ['TURNSTILE_SECRET_KEY'],
                },
            ),
    skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
