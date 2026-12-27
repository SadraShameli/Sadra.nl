import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EmailLink } from '~/lib/auth/EmailLink';
import {
    doorLimits,
    isWithinAll,
    type MailAsker,
    mailKindOf,
} from '~/lib/auth/mailDoor';
import { EmailKind } from '~/lib/email/EmailKind';
import { kindsWithoutRoom } from '~/server/email/mail-budget';
import { MAIL_RULES } from '~/server/email/rules';

import { RequestCounter } from '~tests/stubs/RequestCounter';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const DAYS = 31;
const NO_ROOM = 'no-room';
const TOO_MANY = 'too-many';
const OWNER = 'owner@x.test';

class Site {
    readonly #counter = new RequestCounter();
    readonly #sent = new Map<string, number>();

    async #full(): Promise<readonly string[]> {
        const first = new Date(Date.now() - (DAYS - 1) * DAY_MS)
            .toISOString()
            .slice(0, 10);
        const rows = [...this.#sent]
            .map(([name, sent]) => {
                const [day = '', kind = ''] = name.split(' ');
                return { day, kind, sent };
            })
            .filter(({ day }) => day >= first);
        const db = {
            select: () => ({
                from: () => ({ where: () => Promise.resolve(rows) }),
            }),
        };
        return kindsWithoutRoom(db as never, MAIL_RULES, new Date());
    }

    #send(kind: string): void {
        const name = `${new Date().toISOString().slice(0, 10)} ${kind}`;
        this.#sent.set(name, (this.#sent.get(name) ?? 0) + 1);
    }

    async ask(asker: MailAsker): Promise<string> {
        const { consume } = this.#counter;
        if (!(await isWithinAll(doorLimits(asker), consume))) return TOO_MANY;
        const kind = await mailKindOf(asker, await this.#full(), consume);
        if (kind === null) return NO_ROOM;
        this.#send(kind);
        return kind;
    }

    async notify(): Promise<void> {
        const full = await this.#full();
        if (!full.includes(EmailKind.ReadingCreated)) {
            this.#send(EmailKind.ReadingCreated);
        }
    }

    get total(): number {
        return [...this.#sent.values()].reduce((sum, sent) => sum + sent, 0);
    }
}

function asker(given: Partial<MailAsker>): MailAsker {
    return {
        address: OWNER,
        ip: '198.51.100.1',
        isKnown: false,
        link: EmailLink.SignIn,
        ...given,
    };
}

async function attack(site: Site, visitors: number): Promise<void> {
    for (let visitor = 1; visitor <= visitors; visitor += 1) {
        const ip = `203.0.113.${String(visitor)}`;
        for (let time = 0; time < 12; time += 1) {
            const own = `made-up-${String(visitor)}-${String(time)}@x.test`;
            await site.ask(asker({ ip }));
            await site.ask(asker({ address: own, ip }));
        }
    }
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T06:00:00Z'));
});

afterEach(() => {
    vi.useRealTimers();
});

describe('a month of requests for mail', () => {
    it('serves a person who logs in by link every day', async () => {
        const site = new Site();
        const answers: string[] = [];
        for (let day = 0; day < DAYS; day += 1) {
            await site.notify();
            answers.push(await site.ask(asker({ isKnown: true })));
            vi.advanceTimersByTime(DAY_MS);
        }
        expect(answers).not.toContain(TOO_MANY);
        expect(answers).not.toContain(NO_ROOM);
    });

    it('keeps the way open for a known browser, whoever asks for its address', async () => {
        const site = new Site();
        const answers: string[] = [];
        for (let day = 0; day < DAYS; day += 1) {
            await attack(site, 8);
            await site.notify();
            if (day % 4 === 0) {
                answers.push(await site.ask(asker({ isKnown: true })));
            }
            vi.advanceTimersByTime(DAY_MS);
        }
        expect(answers).toHaveLength(8);
        expect(new Set(answers)).toEqual(new Set([EmailKind.MagicLink]));
        expect(site.total).toBeLessThanOrEqual(MAIL_RULES.budget.mostAMonth);
    });

    it('leaves room for newcomers when one stranger asks all month', async () => {
        const site = new Site();
        const answers: string[] = [];
        for (let day = 0; day < DAYS; day += 1) {
            await attack(site, 1);
            await site.notify();
            if (day % 3 === 0) {
                const person = {
                    address: `person-${String(day)}@x.test`,
                    ip: `192.0.2.${String(day)}`,
                };
                answers.push(
                    await site.ask(
                        asker({ ...person, link: EmailLink.Verification }),
                    ),
                    await site.ask(asker(person)),
                );
            }
            vi.advanceTimersByTime(DAY_MS);
        }
        expect(answers).toHaveLength(22);
        expect(new Set(answers)).toEqual(
            new Set([EmailKind.EmailVerification, EmailKind.NewcomerMagicLink]),
        );
    });

    it('says so to a newcomer when many strangers used up the month', async () => {
        const site = new Site();
        for (let day = 0; day < 10; day += 1) {
            await attack(site, 8);
            vi.advanceTimersByTime(DAY_MS);
        }
        const newcomer = asker({ address: 'new@x.test', ip: '192.0.2.1' });
        await expect(site.ask(newcomer)).resolves.toBe(NO_ROOM);

        vi.advanceTimersByTime(DAYS * DAY_MS);
        await expect(site.ask(newcomer)).resolves.toBe(
            EmailKind.NewcomerMagicLink,
        );
    });

    it('opens an address again within a day', async () => {
        const site = new Site();
        await attack(site, 3);
        const elsewhere = asker({ ip: '192.0.2.1' });
        await expect(site.ask(elsewhere)).resolves.toBe(TOO_MANY);

        vi.advanceTimersByTime(DAY_MS);
        await expect(site.ask(elsewhere)).resolves.not.toBe(TOO_MANY);
    });
});
