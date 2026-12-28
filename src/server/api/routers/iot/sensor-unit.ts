import { TRPCError } from '@trpc/server';
import { eq } from 'drizzle-orm';

import { errorText } from '~/lib/i18n/ErrorText';
import {
    sensorUnitCreateSchema,
    sensorUnitIdSchema,
    sensorUnitUpdateSchema,
} from '~/lib/schemas/sensor-hub';
import {
    adminProcedure,
    createTRPCRouter,
    protectedProcedure,
} from '~/server/api/trpc';
import { sensor, sensorUnit } from '~/server/db/schemas/iot';

import { registryAdminProcedure } from './iotAdminProcedures';

export const sensorUnitRouter = createTRPCRouter({
    create: adminProcedure
        .input(sensorUnitCreateSchema)
        .mutation(async ({ ctx, input }) => {
            const existing = await ctx.db.query.sensorUnit.findFirst({
                columns: { id: true },
                where: (u, { eq: equals }) => equals(u.value, input.value),
            });
            if (existing) {
                throw new TRPCError({
                    code: 'CONFLICT',
                    message: errorText('sensorHub.unitExists', {
                        unit: input.value,
                    }),
                });
            }
            const [row] = await ctx.db
                .insert(sensorUnit)
                .values({ value: input.value })
                .returning({ id: sensorUnit.id });
            return { id: row?.id };
        }),

    delete: adminProcedure
        .input(sensorUnitIdSchema)
        .mutation(async ({ ctx, input }) => {
            const [existing] = await ctx.db
                .select({
                    usedBy: ctx.db.$count(
                        sensor,
                        eq(sensor.unit, sensorUnit.value),
                    ),
                    value: sensorUnit.value,
                })
                .from(sensorUnit)
                .where(eq(sensorUnit.id, input.id));
            if (!existing) {
                throw new TRPCError({
                    code: 'NOT_FOUND',
                    message: errorText('sensorHub.unitNotFound'),
                });
            }
            if (existing.usedBy > 0) {
                throw new TRPCError({
                    code: 'CONFLICT',
                    message: errorText('sensorHub.unitInUse', {
                        count: existing.usedBy,
                        unit: existing.value,
                    }),
                });
            }
            await ctx.db.delete(sensorUnit).where(eq(sensorUnit.id, input.id));
            return { ok: true };
        }),

    list: protectedProcedure.query(async ({ ctx }) => {
        return ctx.db.query.sensorUnit.findMany({
            columns: { id: true, value: true },
            orderBy: (u, { asc }) => [asc(u.value)],
        });
    }),

    update: registryAdminProcedure
        .input(sensorUnitUpdateSchema)
        .mutation(async ({ ctx, input }) => {
            return ctx.db.transaction(async (tx) => {
                const [existing, conflict] = await Promise.all([
                    tx.query.sensorUnit.findFirst({
                        columns: { value: true },
                        where: (u, { eq: equals }) => equals(u.id, input.id),
                    }),
                    tx.query.sensorUnit.findFirst({
                        columns: { id: true },
                        where: (u, { eq: equals }) =>
                            equals(u.value, input.value),
                    }),
                ]);
                if (!existing) {
                    throw new TRPCError({
                        code: 'NOT_FOUND',
                        message: errorText('sensorHub.unitNotFound'),
                    });
                }
                if (existing.value === input.value) return { ok: true };

                if (conflict) {
                    throw new TRPCError({
                        code: 'CONFLICT',
                        message: errorText('sensorHub.unitExists', {
                            unit: input.value,
                        }),
                    });
                }

                await tx
                    .update(sensor)
                    .set({ unit: input.value })
                    .where(eq(sensor.unit, existing.value));
                await tx
                    .update(sensorUnit)
                    .set({ value: input.value })
                    .where(eq(sensorUnit.id, input.id));
                return { ok: true };
            });
        }),
});
