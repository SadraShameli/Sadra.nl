import { describe, expect, it } from 'vitest';

import {
    databaseConnectionString,
    databaseTls,
    isLocalDatabase,
} from '~/server/db/DatabaseConnection';

const REMOTE_URL = 'postgres://app:pw@database.example/app?sslmode=require';

describe('databaseTls', () => {
    it('verifies the server certificate for a remote database', () => {
        expect(databaseTls(REMOTE_URL)).toEqual({ rejectUnauthorized: true });
    });

    it('verifies the certificate when the URL cannot be parsed', () => {
        expect(databaseTls('not a url')).toEqual({ rejectUnauthorized: true });
    });

    it.each([
        'postgres://app:pw@localhost:5432/app',
        'postgres://app:pw@127.0.0.1:5432/app',
        'postgres://app:pw@[::1]:5432/app',
        'postgres://app:pw@db.internal/app?sslmode=disable',
    ])('skips TLS for %s', (url) => {
        expect(databaseTls(url)).toBe(false);
    });
});

describe('databaseConnectionString', () => {
    it('drops driver-only parameters so the explicit TLS option wins', () => {
        expect(
            databaseConnectionString(`${REMOTE_URL}&uselibpqcompat=true`),
        ).toBe('postgres://app:pw@database.example/app');
    });
});

describe('isLocalDatabase', () => {
    it.each([
        'postgres://app:pw@localhost:5532/app',
        'postgres://app:pw@127.0.0.1:5532/app',
        'postgres://app:pw@[::1]:5532/app',
    ])('accepts %s', (url) => {
        expect(isLocalDatabase(url)).toBe(true);
    });

    it.each([
        REMOTE_URL,
        'postgres://app:pw@db.internal/app?sslmode=disable',
        'postgres://app:pw@localhost.example/app',
        'not a url',
        '',
    ])('refuses "%s"', (url) => {
        expect(isLocalDatabase(url)).toBe(false);
    });
});
