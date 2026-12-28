import { z } from 'zod';

import { isCurrencyCode } from '~/lib/accounting/core/CurrencyCode';
import { errorText } from '~/lib/i18n/ErrorText';

export const currencyCodeSchema = z
    .string()
    .refine((value) => isCurrencyCode(value), {
        error: errorText('accounting.currencyUnknown'),
    })
    .brand('CurrencyCode');

export * from '~/lib/accounting/core/CurrencyCode';
