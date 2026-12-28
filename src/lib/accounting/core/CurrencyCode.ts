import * as currencies from 'dinero.js/currencies';
import type { z } from 'zod';

export const CURRENCY_CODES: readonly string[] = Object.values(currencies)
    .map(({ code }) => code)
    .toSorted((a, b) => a.localeCompare(b));

const KNOWN_CURRENCY_CODES = new Set(CURRENCY_CODES);

export type CurrencyCode = string & z.core.$brand<'CurrencyCode'>;

export function isCurrencyCode(value: string): value is CurrencyCode {
    return KNOWN_CURRENCY_CODES.has(value);
}

function knownCurrencyCode(value: string): CurrencyCode {
    if (!isCurrencyCode(value))
        throw new RangeError(`Unknown currency code: "${value}"`);
    return value;
}

export const EUR_CODE = knownCurrencyCode(currencies.EUR.code);
export const USD_CODE = knownCurrencyCode(currencies.USD.code);
