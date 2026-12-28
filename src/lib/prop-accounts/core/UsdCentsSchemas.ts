import { formCentsSchema } from '~/lib/schemas/formDollars';

import { INT4_MAX, INT4_MIN, usdCents } from './UsdCents';

export const usdCentsSchema = formCentsSchema({
    max: INT4_MAX,
    min: INT4_MIN,
}).transform(usdCents);

export const nonNegativeUsdCentsSchema = formCentsSchema({
    max: INT4_MAX,
    min: 0,
}).transform(usdCents);

export const positiveUsdCentsSchema = formCentsSchema({
    max: INT4_MAX,
    min: 1,
}).transform(usdCents);
