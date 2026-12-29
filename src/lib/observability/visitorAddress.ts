// https://www.cloudflare.com/ips-v4 and https://www.cloudflare.com/ips-v6
const CLOUDFLARE_RANGES = [
    '173.245.48.0/20',
    '103.21.244.0/22',
    '103.22.200.0/22',
    '103.31.4.0/22',
    '141.101.64.0/18',
    '108.162.192.0/18',
    '190.93.240.0/20',
    '188.114.96.0/20',
    '197.234.240.0/22',
    '198.41.128.0/17',
    '162.158.0.0/15',
    '104.16.0.0/13',
    '104.24.0.0/14',
    '172.64.0.0/13',
    '131.0.72.0/22',
    '2400:cb00::/32',
    '2606:4700::/32',
    '2803:f800::/32',
    '2405:b500::/32',
    '2405:8100::/32',
    '2a06:98c0::/29',
    '2c0f:f248::/32',
];

const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;

const CLOUDFLARE_BITS = CLOUDFLARE_RANGES.map((range) => {
    const [network = '', prefix] = range.split('/');
    const bits = bitsOf(network);
    return { length: bits.length, start: bits.slice(0, Number(prefix)) };
});

// The last entry is whoever connected to our proxy. Only when that is Cloudflare
// does the one before it count, and never one further: a Cloudflare Worker
// connects from these ranges too and writes what it likes further left.
export function visitorAddress(forwarded?: null | string): null | string {
    const entries = forwarded?.split(',').map((entry) => entry.trim()) ?? [];
    const peer = entries.at(-1) ?? '';
    const address = isCloudflare(peer) ? (entries.at(-2) ?? '') : peer;
    return bitsOf(address) === '' ? null : address;
}

export function addressOfVisitor(headers: Headers): null | string {
    return visitorAddress(headers.get('x-forwarded-for'));
}

function binary(numbers: number[], width: number): string {
    return numbers
        .map((number) => number.toString(2).padStart(width, '0'))
        .join('');
}

// The 32 or 128 bits of an address, or nothing when it is none.
function bitsOf(address: string): string {
    if (IPV4.test(address)) {
        const bytes = address.split('.').map(Number);
        return bytes.every((byte) => byte < 256) ? binary(bytes, 8) : '';
    }
    const url = `http://[${address}]`;
    if (!address.includes(':') || !URL.canParse(url)) return '';
    const [head = '', tail] = new URL(url).hostname.slice(1, -1).split('::');
    const groups = (part = '') => (part === '' ? [] : part.split(':'));
    const left = groups(head);
    const right = groups(tail);
    const zeros = Array.from(
        { length: 8 - left.length - right.length },
        () => '0',
    );
    return binary(
        [...left, ...zeros, ...right].map((group) => Number(`0x${group}`)),
        16,
    );
}

function isCloudflare(address: string): boolean {
    const bits = bitsOf(address);
    return CLOUDFLARE_BITS.some(
        ({ length, start }) => bits.length === length && bits.startsWith(start),
    );
}
