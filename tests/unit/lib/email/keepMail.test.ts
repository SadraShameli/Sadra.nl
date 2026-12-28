import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
    createFakeDatabase,
    insertedColumnValues,
    writeTable,
} from '~tests/unit/server/fakeDatabase';

import { EmailKind } from '~/lib/email/EmailKind';
import { keepMail } from '~/lib/email/keepMail';
import type { EmailMessage } from '~/lib/email/message';
import { ContactFormEmail } from '~/lib/email/messages/contact-form';
import { DeviceCreatedEmail } from '~/lib/email/messages/device-created';
import { LoudnessAlertEmail } from '~/lib/email/messages/loudness-alert';
import { PasswordResetEmail } from '~/lib/email/messages/password-reset';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

const state = vi.hoisted(() => ({
    info: vi.fn(),
    settings: null as null | object,
}));

vi.mock('~/lib/observability/logger', () => ({ logger: { info: state.info } }));
vi.mock('~/server/email/mail', () => ({ mailSettings: () => state.settings }));

const TEXT = textIn(Locale.English, 'email');
const RESET_URL = 'https://sadra.nl/reset-password/abc123';

const bodySchema = z.looseObject({
    headers: z.record(z.string(), z.string()),
    html: z.string(),
    reply_to: z.array(z.string()).optional(),
    text: z.string(),
    to: z.array(z.string()),
});

async function keep(message: EmailMessage) {
    const { database, queries } = createFakeDatabase((query) =>
        writeTable(query) === null ? [] : [{ written_by: '1' }],
    );
    const isKept = await keepMail(database, message);
    return {
        isKept,
        rows: queries
            .filter((query) => writeTable(query) !== null)
            .map((query) => ({
                body: bodySchema.parse(
                    JSON.parse(String(insertedColumnValues(query, 'body')[0])),
                ),
                kind: insertedColumnValues(query, 'kind')[0],
            })),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    state.settings = {};
});

describe('keepMail', () => {
    it('writes the finished mail as one row, in both forms', async () => {
        const { isKept, rows } = await keep(
            new PasswordResetEmail(TEXT, 'jane@example.com', RESET_URL),
        );

        expect(isKept).toBe(true);
        expect(rows).toHaveLength(1);
        const [row] = rows;
        expect(row?.kind).toBe(EmailKind.PasswordReset);
        expect(row?.body).toMatchObject({
            headers: { 'Auto-Submitted': 'auto-generated' },
            to: ['jane@example.com'],
        });
        expect(row?.body.html).toContain('<html');
        expect(row?.body.text).toContain('Reset your password');
        expect(row?.body.text).toContain(RESET_URL);
        expect(row?.body.text).not.toContain('<');
        expect(row?.body).not.toHaveProperty('reply_to');
        expect(row?.body).not.toHaveProperty('from');
    });

    it('lets who gets notices switch them off from the mail', async () => {
        const { rows } = await keep(
            new DeviceCreatedEmail(TEXT, 'jane@example.com', {
                deviceId: 7,
                deviceName: 'Garden Sensor',
            }),
        );

        expect(rows[0]?.body.headers['List-Unsubscribe']).toMatch(
            /^<https?:\/\/[^>]+\/profile\/sensor-hub\?tab=subscriptions>$/u,
        );
        expect(rows[0]?.body.html).toContain('Manage notifications');
    });

    it('answers a contact message to its sender', async () => {
        const { rows } = await keep(
            new ContactFormEmail(
                'root@example.com',
                'Nina',
                'nina@example.com',
                '198.51.100.4',
                'First line\nSecond line',
            ),
        );

        expect(rows[0]?.body.reply_to).toEqual(['nina@example.com']);
        expect(rows[0]?.body.text).toContain('First line\nSecond line');
    });

    it('says when a limit is reached, and to whom never', async () => {
        const alert = () =>
            keep(
                new LoudnessAlertEmail(TEXT, 'jane@example.com', {
                    threshold: 70,
                    value: 82,
                }),
            );
        for (let time = 0; time < 3; time += 1) await alert();
        const { isKept, rows } = await alert();

        expect(isKept).toBe(false);
        expect(rows).toEqual([]);
        expect(JSON.stringify(state.info.mock.calls)).toContain(
            EmailKind.LoudnessAlert,
        );
        expect(JSON.stringify(state.info.mock.calls)).not.toContain('jane');
    });

    it('refuses and writes nothing while nobody would send it', async () => {
        state.settings = null;
        const { database, queries } = createFakeDatabase(() => []);

        await expect(
            keepMail(
                database,
                new PasswordResetEmail(TEXT, 'jane@example.com', RESET_URL),
            ),
        ).rejects.toThrow('no settings');
        expect(queries).toEqual([]);
    });

    it.each([
        'nina@example.com\r\nBcc: all@example.com',
        'nina@example.com, other@example.com',
        'Nina <nina@example.com>',
        '',
    ])('refuses %j as a reply address', (address) => {
        expect(
            () =>
                new ContactFormEmail('root@example.com', 'N', address, '', ''),
        ).toThrow();
    });
});
