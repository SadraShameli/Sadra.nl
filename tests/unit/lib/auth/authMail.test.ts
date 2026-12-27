import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    forgetMailTo,
    keepAuthMail,
    keepChosenMail,
} from '~/lib/auth/authMail';
import { chooseMailKind, withMailChoice } from '~/lib/auth/mailChoice';
import { EmailKind } from '~/lib/email/EmailKind';
import { MagicLinkEmail } from '~/lib/email/messages/magic-link';
import { signUpNoticeId } from '~/lib/email/messages/signup-notification';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

import {
    createFakeDatabase,
    type FakeRow,
    type IssuedQuery,
} from '~tests/unit/server/fakeDatabase';

const state = vi.hoisted(() => ({
    captureError: vi.fn(),
    database: {},
    keepMail:
        vi.fn<(db: unknown, message: { kind: string }) => Promise<boolean>>(),
}));

vi.mock('~/lib/email', async () => ({
    ...(await import('~/lib/email/messages/signup-notification')),
    keepMail: state.keepMail,
}));
vi.mock('~/lib/observability/logger', () => ({
    captureError: state.captureError,
}));
vi.mock('~/server/db', () => ({
    db: new Proxy(
        {},
        { get: (_target, key) => Reflect.get(state.database, key) as unknown },
    ),
}));

const EMAIL = 'Member@x.test';

function linkOf(kind?: EmailKind): MagicLinkEmail {
    return new MagicLinkEmail(
        textIn(Locale.English, 'email'),
        EMAIL,
        'https://sadra.nl/api/auth/magic-link/verify?token=abc',
        '481920',
        kind,
    );
}

function answerWith(respond: (query: IssuedQuery) => FakeRow[]) {
    const { database, queries } = createFakeDatabase(respond);
    state.database = database;
    return queries;
}

function keptKinds(): string[] {
    return state.keepMail.mock.calls.map(([, { kind }]) => kind);
}

beforeEach(() => {
    vi.resetAllMocks();
    state.keepMail.mockResolvedValue(true);
});

describe('mail about an account', () => {
    it('is tried once more when no connection was free, and not otherwise', async () => {
        state.keepMail.mockRejectedValueOnce(
            new Error('timeout exceeded when trying to connect'),
        );
        await keepAuthMail(linkOf());
        expect(state.keepMail).toHaveBeenCalledTimes(2);

        state.keepMail.mockRejectedValueOnce(new Error('refused'));
        await expect(keepAuthMail(linkOf())).rejects.toThrow('refused');
        expect(state.keepMail).toHaveBeenCalledTimes(3);
    });

    it('takes the kind the door chose, also after a pause', async () => {
        await withMailChoice(async () => {
            chooseMailKind(EmailKind.MagicLink);
            await new Promise((resolve) => {
                setTimeout(resolve, 1);
            });
            await keepChosenMail(EmailKind.NewcomerMagicLink, linkOf);
        });
        expect(keptKinds()).toEqual([EmailKind.MagicLink]);
    });

    it('takes the ordinary kind when no door was passed', async () => {
        await keepChosenMail(EmailKind.NewcomerMagicLink, linkOf);
        await withMailChoice(() =>
            keepChosenMail(EmailKind.NewcomerMagicLink, linkOf),
        );
        expect(keptKinds()).toEqual([
            EmailKind.NewcomerMagicLink,
            EmailKind.NewcomerMagicLink,
        ]);
    });

    it('is forgotten with the person, and so is the notice about the person', async () => {
        const body = (to: string) =>
            JSON.stringify({ subject: '', text: '', to: [to] });
        const queries = answerWith(({ text }) =>
            text.startsWith('select')
                ? [
                      { body: body('gone@x.test'), id: 'theirs' },
                      { body: body('other@x.test'), id: 'of-another' },
                  ]
                : [],
        );
        await forgetMailTo({ email: 'gone@x.test', id: 'user-7' });
        const removed = queries.filter(({ text }) =>
            text.startsWith('delete from "mail_outbox"'),
        );
        expect(removed.map(({ params }) => params)).toEqual([
            [signUpNoticeId('user-7')],
            ['theirs'],
        ]);
        expect(signUpNoticeId('user-7')).toMatch(
            /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/u,
        );
    });

    it('never lets a removal fail', async () => {
        answerWith(() => {
            throw new Error('no connection');
        });
        await forgetMailTo({ email: 'gone@x.test', id: 'user-7' });
        expect(state.captureError).toHaveBeenCalledOnce();
        expect(JSON.stringify(state.captureError.mock.calls)).not.toContain(
            'gone@x.test',
        );
    });
});
