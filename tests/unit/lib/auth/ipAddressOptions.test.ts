import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { describe, expect, it } from 'vitest';

import {
    authIpAddressOptions,
    authRateLimitOptions,
    withVisitorAddress,
} from '~/lib/auth/rateLimitOptions';

interface RateLimitRow {
    readonly key: string;
}

describe('authIpAddressOptions', () => {
    it('keys rate limits on the client address behind Cloudflare, whatever the client claims', async () => {
        const rateLimit: RateLimitRow[] = [];
        const auth = betterAuth({
            advanced: { ipAddress: authIpAddressOptions },
            baseURL: 'http://localhost:3000',
            database: memoryAdapter({
                account: [],
                rateLimit,
                session: [],
                user: [],
                verification: [],
            }),
            emailAndPassword: { enabled: true },
            rateLimit: authRateLimitOptions(true),
            secret: 'ip-address-test-secret-0123456789',
        });

        await auth.handler(
            withVisitorAddress(
                new Request('http://localhost:3000/api/auth/sign-in/email', {
                    body: JSON.stringify({
                        email: 'nobody@x.test',
                        password: 'Quartz-Lantern-Harbor-97',
                    }),
                    headers: {
                        'content-type': 'application/json',
                        origin: 'http://localhost:3000',
                        'x-forwarded-for':
                            '203.0.113.9, 198.51.100.4, 172.64.0.1',
                        'x-real-ip': '203.0.113.9',
                        'x-visitor-address': '203.0.113.9',
                    },
                    method: 'POST',
                }),
            ),
        );

        expect(rateLimit.map((row) => row.key)).toEqual([
            '198.51.100.4|/sign-in/email',
        ]);
    });
});
