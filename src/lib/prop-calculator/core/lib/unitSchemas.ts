import { z } from 'zod';

import { contracts, dollars, fraction, percent, points } from './units';

export const contractCountSchema = z
    .number()
    .int()
    .positive()
    .transform(contracts);

export const dollarsSchema = z.number().transform(dollars);

export const nonNegativeDollarsSchema = z
    .number()
    .nonnegative()
    .transform(dollars);

export const payoutRequestSizeSchema = z.number().positive();

export const fractionSchema = z.number().min(0).max(1).transform(fraction);

export const percentSchema = z.number().min(0).max(100).transform(percent);

export const pointsSchema = z.number().positive().transform(points);
