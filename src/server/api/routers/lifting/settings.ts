import { eq } from 'drizzle-orm';
import 'server-only';

import {
    availablePlatesSchema,
    updateSettingsInputSchema,
} from '~/lib/lifting/schemas';
import { createTRPCRouter, protectedProcedure } from '~/server/api/trpc';
import { liftingSettings } from '~/server/db';

const SHOWN_SETTINGS = {
    availablePlatesKg: liftingSettings.availablePlatesKg,
    barWeightKg: liftingSettings.barWeightKg,
    defaultRestSeconds: liftingSettings.defaultRestSeconds,
    unitDistance: liftingSettings.unitDistance,
    unitLength: liftingSettings.unitLength,
    unitWeight: liftingSettings.unitWeight,
    weekStart: liftingSettings.weekStart,
};

export const liftingSettingsRouter = createTRPCRouter({
    get: protectedProcedure.query(async ({ ctx }) => {
        const [existing] = await ctx.db
            .select(SHOWN_SETTINGS)
            .from(liftingSettings)
            .where(eq(liftingSettings.userId, ctx.userId));
        if (existing) {
            return {
                ...existing,
                availablePlatesKg:
                    availablePlatesSchema.safeParse(existing.availablePlatesKg)
                        .data ?? [],
            };
        }

        const [created] = await ctx.db
            .insert(liftingSettings)
            .values({ userId: ctx.userId })
            .onConflictDoUpdate({
                set: { userId: ctx.userId },
                target: liftingSettings.userId,
            })
            .returning(SHOWN_SETTINGS);
        if (!created) {
            throw new Error('Failed to initialize lifting settings');
        }
        return created;
    }),

    update: protectedProcedure
        .input(updateSettingsInputSchema)
        .mutation(async ({ ctx, input }) => {
            await ctx.db
                .insert(liftingSettings)
                .values({
                    userId: ctx.userId,
                    ...input,
                })
                .onConflictDoUpdate({
                    set: { ...input, updatedAt: new Date() },
                    target: liftingSettings.userId,
                });
            return { ok: true };
        }),
});
