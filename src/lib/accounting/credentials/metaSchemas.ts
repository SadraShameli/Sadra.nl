import { z } from 'zod';

import { CredentialKind } from '~/lib/accounting/credentials/CredentialKind';

export const CREDENTIAL_META_SCHEMAS: Readonly<
    Record<CredentialKind, z.ZodType<Record<string, unknown>>>
> = {
    [CredentialKind.EBoekhouden]: z
        .object({
            source: z.string().min(1).max(32).optional(),
        })
        .strict(),
    [CredentialKind.Moneybird]: z
        .object({
            administrationId: z.string().min(1),
        })
        .strict(),
    [CredentialKind.Plane]: z.object({}),
    [CredentialKind.Rise]: z.object({}).strict(),
    [CredentialKind.Wise]: z
        .object({
            includeIncoming: z.boolean().optional(),
            profileId: z.coerce.number().int().positive(),
            sandbox: z.boolean().optional(),
        })
        .strict(),
};
