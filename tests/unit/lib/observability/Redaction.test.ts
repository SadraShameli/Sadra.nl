import { DrizzleQueryError } from 'drizzle-orm/errors';
import { describe, expect, it } from 'vitest';

import {
    logLine,
    redactedFields,
    serializeError,
    withoutSecrets,
} from '~/lib/observability/Redaction';

const SESSION_TOKEN = 'zq81session0token0value0that0must0not0leak';

function failedSessionInsert(): DrizzleQueryError {
    return new DrizzleQueryError(
        'insert into "sadranl_session" ("id", "token", "user_id") values ($1, $2, $3)',
        ['session-1', SESSION_TOKEN, 'user-1'],
        new Error('canceling statement due to statement timeout'),
    );
}

describe('serializeError', () => {
    it('keeps the failed query but drops its bound parameters', () => {
        const serialized = JSON.stringify(
            serializeError(failedSessionInsert()),
        );

        expect(serialized).not.toContain(SESSION_TOKEN);
        expect(serialized).toContain('insert into');
        expect(serialized).toContain('statement timeout');
    });
});

describe('a failed query in the log', () => {
    it('loses its bound parameters in texts and beside them', () => {
        const { message, stack } = failedSessionInsert();
        const logged = {
            message,
            params: ['session-1', SESSION_TOKEN],
            query: 'insert into "sadranl_session"',
            stack,
        };

        const written = JSON.stringify(
            redactedFields({
                details: [message, `${stack}\n${stack}`],
                err: { cause: logged },
                retries: 2,
            }),
        );

        expect(written).not.toContain(SESSION_TOKEN);
        expect(written).toContain('insert into');
        expect(written).toContain('"retries":2');
    });

    it('loses them inside class instances too', () => {
        class FailedQuery {
            readonly params = [SESSION_TOKEN];
            readonly query = 'select 1';
        }

        expect(redactedFields({ failed: new FailedQuery() })).toEqual({
            failed: { query: 'select 1' },
        });
    });
});

describe('logLine', () => {
    it.each([
        [
            'No postgres://site:secret@database/site here',
            'No postgres://database/site here',
        ],
        [
            'At /api/auth/reset-password/abc123?callbackURL=%2F now',
            'At /api/auth/reset-password/[Filtered]?* now',
        ],
        ['{"otp":"481920"}', '{"otp":"[Filtered]"}'],
        ['bad link eyJhbGciOiJI.eyJlbWFpbCI6.c2ln-_x', 'bad link [Filtered]'],
        ['The disk is full', 'The disk is full'],
    ])('turns %s into %s', (line, expected) => {
        expect(logLine(line)).toBe(expected);
        expect(logLine(expected)).toBe(expected);
    });
});

describe('withoutSecrets', () => {
    it.each([
        [
            '/reset-password?token=abc123&x=1',
            '/reset-password?token=[Filtered]&x=1',
        ],
        [
            '/api/auth/reset-password/abc123?callbackURL=%2F',
            '/api/auth/reset-password/[Filtered]?callbackURL=%2F',
        ],
        ['/a?token=a%2Fb#top', '/a?token=[Filtered]#top'],
        [
            '/login?next=%2Freset-password%3Ftoken%3Dabc123%26x%3D1',
            '/login?next=%2Freset-password%3Ftoken%3D[Filtered]%26x%3D1',
        ],
        [
            '/api/auth/callback/google?state=abc&code=def',
            '/api/auth/callback/google?state=[Filtered]&code=[Filtered]',
        ],
        ['bad link eyJhbGciOiJI.eyJlbWFpbCI6.c2ln-_x', 'bad link [Filtered]'],
        [
            '{"otp":"481920","newPassword": "a b","id":"1"}',
            '{"otp":"[Filtered]","newPassword": "[Filtered]","id":"1"}',
        ],
        [
            String.raw`"{\"password\":\"x&y\",\"id\":1}"`,
            String.raw`"{\"password\":\"[Filtered]\",\"id\":1}"`,
        ],
        ['/reset-password', '/reset-password'],
        [
            '/profile/prop-calculator?plan=a&wr=0.4',
            '/profile/prop-calculator?plan=a&wr=0.4',
        ],
    ])('turns %s into %s', (text, expected) => {
        expect(withoutSecrets(text)).toBe(expected);
        expect(withoutSecrets(expected)).toBe(expected);
    });
});

describe('redactedFields', () => {
    it('hides secret fields at every depth and keeps the rest', () => {
        const at = new Date(0);
        const loop: Record<string, unknown> = { id: 1 };
        loop.self = loop;
        expect(
            redactedFields({
                at,
                filter: { params: ['kept'] },
                list: [{ otp: '481920' }, '/a?token=abc'],
                loop,
                nested: { Token: 'abc', userId: 'user-1' },
                newPassword: 'x',
                otp: 481_920,
                page: new URL('https://sadra.nl/a?token=abc'),
                'set-cookie': ['session_token=abc'],
            }),
        ).toEqual({
            at,
            filter: { params: ['kept'] },
            list: [{ otp: '[Filtered]' }, '/a?*'],
            loop: { id: 1, self: '[Circular]' },
            nested: { Token: '[Filtered]', userId: 'user-1' },
            newPassword: '[Filtered]',
            otp: '[Filtered]',
            page: 'https://sadra.nl/a?*',
            'set-cookie': '[Filtered]',
        });
    });
});
