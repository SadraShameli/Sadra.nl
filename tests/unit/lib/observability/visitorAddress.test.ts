import { describe, expect, it } from 'vitest';

import { visitorAddress } from '~/lib/observability/visitorAddress';

const VISITOR = '192.0.2.44';
const VISITOR_V6 = '2001:db8::44';
const FORGED = '198.51.100.1';

describe('the address of a visitor', () => {
    it.each([
        ['direct', VISITOR, VISITOR],
        ['direct over IPv6', VISITOR_V6, VISITOR_V6],
        ['through Cloudflare over IPv4', `${VISITOR}, 172.64.0.1`, VISITOR],
        [
            'through Cloudflare over IPv6',
            `${VISITOR_V6}, 2606:4700::6810:84e5`,
            VISITOR_V6,
        ],
        [
            'with a forged address in front',
            `${FORGED}, ${VISITOR}, 104.16.0.1`,
            VISITOR,
        ],
        [
            'direct, claiming to come through Cloudflare',
            `${FORGED}, 172.64.0.1, ${VISITOR}`,
            VISITOR,
        ],
        [
            'two Cloudflare addresses behind a forged one',
            `${FORGED}, 172.64.0.1, 104.16.0.1`,
            '172.64.0.1',
        ],
        ['just outside a range', `${FORGED}, 172.72.0.0`, '172.72.0.0'],
        ['empty', '', null],
        ['missing', null, null],
        ['only Cloudflare', '172.64.0.1', null],
        ['not an address', `${VISITOR}, unknown`, null],
    ])('%s', (_, forwarded, address) => {
        expect(visitorAddress(forwarded)).toBe(address);
    });
});
