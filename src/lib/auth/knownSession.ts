import { z } from 'zod';

export const knownSessionSchema = z
    .object({ user: z.object({ id: z.string() }) })
    .nullable();
