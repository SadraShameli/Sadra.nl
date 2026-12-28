import 'server-only';
import { TRPCError } from '@trpc/server';
import { and, asc, eq, inArray, ne } from 'drizzle-orm';

import { errorText } from '~/lib/i18n/ErrorText';
import { localeFromHeaders } from '~/lib/i18n/requestLocale';
import { textIn } from '~/lib/i18n/textIn';
import {
    programDayName,
    programDescription,
    programName,
} from '~/lib/lifting/programs/BuiltInProgramText';
import { positionWithin } from '~/lib/lifting/programs/programPosition';
import {
    customProgramInputSchema,
    enrollProgramInputSchema,
    exerciseSlugActionSchema,
    idActionSchema,
    updateCustomProgramInputSchema,
    updateUserProgramInputSchema,
} from '~/lib/lifting/schemas';
import { USER_PROGRAM_STATUS } from '~/lib/lifting/types';
import { createTRPCRouter, protectedProcedure } from '~/server/api/trpc';
import { liftingProgram, liftingUserProgram } from '~/server/db';
import { integerById } from '~/server/db/integerById';

import { programVisibleTo } from './visibility';

const NAME_LENGTH = 128;
const SLUG_NAME_LENGTH = 80;

export const liftingProgramRouter = createTRPCRouter({
    cloneToCustom: protectedProcedure
        .input(idActionSchema)
        .mutation(async ({ ctx, input }) => {
            const program = await ctx.db.query.liftingProgram.findFirst({
                columns: {
                    category: true,
                    daysPerWeek: true,
                    description: true,
                    isOfficial: true,
                    lengthWeeks: true,
                    name: true,
                    schedule: true,
                    slug: true,
                },
                where: and(
                    eq(liftingProgram.id, input.id),
                    programVisibleTo(ctx.userId),
                ),
            });
            if (!program) {
                throw new TRPCError({
                    code: 'NOT_FOUND',
                    message: errorText('lifting.programNotFound'),
                });
            }
            const locale = localeFromHeaders(ctx.headers);
            const { t } = textIn(locale, 'lifting');
            const common = textIn(locale, 'common');
            const slug = `${program.slug.slice(0, SLUG_NAME_LENGTH)}-copy-${Date.now().toString(36)}`;
            const [row] = await ctx.db
                .insert(liftingProgram)
                .values({
                    category: program.category,
                    daysPerWeek: program.daysPerWeek,
                    description: programDescription(t, program),
                    isOfficial: false,
                    isPublic: false,
                    lengthWeeks: program.lengthWeeks,
                    name: t('programs.copyName', {
                        name: programName(common.t, program.name),
                    }).slice(0, NAME_LENGTH),
                    ownerId: ctx.userId,
                    schedule: {
                        weeks: program.schedule.weeks.map((week) => ({
                            ...week,
                            days: week.days.map((day) => ({
                                ...day,
                                name: programDayName(t, day.name),
                            })),
                        })),
                    },
                    slug,
                })
                .returning({
                    id: liftingProgram.id,
                    slug: liftingProgram.slug,
                });
            if (!row) {
                throw new TRPCError({
                    code: 'INTERNAL_SERVER_ERROR',
                    message: errorText('lifting.programNotCloned'),
                });
            }
            return row;
        }),

    createCustom: protectedProcedure
        .input(customProgramInputSchema)
        .mutation(async ({ ctx, input }) => {
            const baseSlug = input.name
                .toLowerCase()
                .replaceAll(/[^a-z0-9]+/g, '-')
                .replaceAll(/^-+|-+$/g, '')
                .slice(0, SLUG_NAME_LENGTH);
            const slug = `${baseSlug || 'program'}-${Date.now().toString(36)}`;
            const [row] = await ctx.db
                .insert(liftingProgram)
                .values({
                    category: input.category,
                    daysPerWeek: input.daysPerWeek,
                    description: input.description ?? null,
                    isOfficial: false,
                    isPublic: false,
                    lengthWeeks: input.lengthWeeks,
                    name: input.name,
                    ownerId: ctx.userId,
                    schedule: input.schedule,
                    slug,
                })
                .returning({
                    id: liftingProgram.id,
                    slug: liftingProgram.slug,
                });
            if (!row) {
                throw new TRPCError({
                    code: 'INTERNAL_SERVER_ERROR',
                    message: errorText('lifting.programNotCreated'),
                });
            }
            return row;
        }),

    deleteCustom: protectedProcedure
        .input(idActionSchema)
        .mutation(async ({ ctx, input }) => {
            await ctx.db
                .delete(liftingProgram)
                .where(
                    and(
                        eq(liftingProgram.id, input.id),
                        eq(liftingProgram.ownerId, ctx.userId),
                        eq(liftingProgram.isOfficial, false),
                    ),
                );
            return { ok: true };
        }),

    enroll: protectedProcedure
        .input(enrollProgramInputSchema)
        .mutation(async ({ ctx, input }) => {
            const program = await ctx.db.query.liftingProgram.findFirst({
                columns: { id: true },
                where: and(
                    eq(liftingProgram.id, input.programId),
                    programVisibleTo(ctx.userId),
                ),
            });
            if (!program) {
                throw new TRPCError({
                    code: 'NOT_FOUND',
                    message: errorText('lifting.programNotFound'),
                });
            }
            await ctx.db
                .update(liftingUserProgram)
                .set({ status: USER_PROGRAM_STATUS.PAUSED })
                .where(isActiveFor(ctx.userId));
            const [row] = await ctx.db
                .insert(liftingUserProgram)
                .values({
                    oneRepMaxes: input.oneRepMaxes,
                    programId: input.programId,
                    startDate: input.startDate,
                    userId: ctx.userId,
                })
                .returning({ id: liftingUserProgram.id });
            if (!row) {
                throw new TRPCError({
                    code: 'INTERNAL_SERVER_ERROR',
                    message: errorText('lifting.enrollFailed'),
                });
            }
            return row;
        }),

    get: protectedProcedure
        .input(exerciseSlugActionSchema)
        .query(async ({ ctx, input }) => {
            const row = await ctx.db.query.liftingProgram.findFirst({
                columns: {
                    category: true,
                    daysPerWeek: true,
                    description: true,
                    id: true,
                    isOfficial: true,
                    lengthWeeks: true,
                    name: true,
                    schedule: true,
                    slug: true,
                    updatedAt: true,
                },
                where: and(
                    eq(liftingProgram.slug, input.slug),
                    programVisibleTo(ctx.userId),
                ),
            });
            if (!row) {
                throw new TRPCError({
                    code: 'NOT_FOUND',
                    message: errorText('lifting.programNotFound'),
                });
            }
            return row;
        }),

    listMine: protectedProcedure.query(async ({ ctx }) => {
        const [owned, enrollments] = await Promise.all([
            ctx.db
                .select({
                    category: liftingProgram.category,
                    daysPerWeek: liftingProgram.daysPerWeek,
                    description: liftingProgram.description,
                    id: liftingProgram.id,
                    isOfficial: liftingProgram.isOfficial,
                    lengthWeeks: liftingProgram.lengthWeeks,
                    name: liftingProgram.name,
                    slug: liftingProgram.slug,
                })
                .from(liftingProgram)
                .where(eq(liftingProgram.ownerId, ctx.userId))
                .orderBy(asc(liftingProgram.name)),
            ctx.db
                .select({
                    currentDay: liftingUserProgram.currentDay,
                    currentWeek: liftingUserProgram.currentWeek,
                    id: liftingUserProgram.id,
                    oneRepMaxes: liftingUserProgram.oneRepMaxes,
                    programId: liftingUserProgram.programId,
                    startDate: liftingUserProgram.startDate,
                    status: liftingUserProgram.status,
                })
                .from(liftingUserProgram)
                .where(eq(liftingUserProgram.userId, ctx.userId)),
        ]);
        return { enrollments, owned };
    }),

    schedules: protectedProcedure.query(async ({ ctx }) => {
        const followed = ctx.db
            .select({ id: liftingUserProgram.programId })
            .from(liftingUserProgram)
            .where(
                and(
                    eq(liftingUserProgram.userId, ctx.userId),
                    ne(
                        liftingUserProgram.status,
                        USER_PROGRAM_STATUS.COMPLETED,
                    ),
                ),
            );
        return ctx.db
            .select({
                programId: liftingProgram.id,
                schedule: liftingProgram.schedule,
            })
            .from(liftingProgram)
            .where(
                and(
                    inArray(liftingProgram.id, followed),
                    programVisibleTo(ctx.userId),
                ),
            );
    }),

    unenroll: protectedProcedure
        .input(idActionSchema)
        .mutation(async ({ ctx, input }) => {
            await ctx.db
                .delete(liftingUserProgram)
                .where(
                    and(
                        eq(liftingUserProgram.id, input.id),
                        eq(liftingUserProgram.userId, ctx.userId),
                    ),
                );
            return { ok: true };
        }),

    updateCustom: protectedProcedure
        .input(updateCustomProgramInputSchema)
        .mutation(async ({ ctx, input }) =>
            ctx.db.transaction(async (tx) => {
                const [row] = await tx
                    .update(liftingProgram)
                    .set({
                        category: input.category,
                        daysPerWeek: input.daysPerWeek,
                        description: input.description ?? null,
                        lengthWeeks: input.lengthWeeks,
                        name: input.name,
                        schedule: input.schedule,
                        updatedAt: new Date(),
                    })
                    .where(
                        and(
                            eq(liftingProgram.id, input.id),
                            eq(liftingProgram.ownerId, ctx.userId),
                            eq(liftingProgram.isOfficial, false),
                        ),
                    )
                    .returning({ slug: liftingProgram.slug });
                if (!row) {
                    throw new TRPCError({
                        code: 'NOT_FOUND',
                        message: errorText('lifting.programNotFound'),
                    });
                }
                const enrollments = await tx
                    .select({
                        day: liftingUserProgram.currentDay,
                        id: liftingUserProgram.id,
                        week: liftingUserProgram.currentWeek,
                    })
                    .from(liftingUserProgram)
                    .where(
                        and(
                            eq(liftingUserProgram.programId, input.id),
                            eq(liftingUserProgram.userId, ctx.userId),
                        ),
                    );
                const moved = enrollments.flatMap(({ id, ...position }) => {
                    const { day, week } = positionWithin(
                        input.schedule,
                        position,
                    );
                    return day === position.day && week === position.week
                        ? []
                        : [{ day, id, week }];
                });
                if (moved.length > 0) {
                    await tx
                        .update(liftingUserProgram)
                        .set({
                            currentDay: integerById(
                                liftingUserProgram.id,
                                moved.map(({ day, id }) => [id, day]),
                            ),
                            currentWeek: integerById(
                                liftingUserProgram.id,
                                moved.map(({ id, week }) => [id, week]),
                            ),
                            updatedAt: new Date(),
                        })
                        .where(
                            and(
                                inArray(
                                    liftingUserProgram.id,
                                    moved.map(({ id }) => id),
                                ),
                                eq(liftingUserProgram.userId, ctx.userId),
                            ),
                        );
                }
                return row;
            }),
        ),

    updateEnrollment: protectedProcedure
        .input(updateUserProgramInputSchema)
        .mutation(async ({ ctx, input }) =>
            ctx.db.transaction(async (tx) => {
                const { from, id, ...rest } = input;
                const updatedAt = new Date();
                const [updated] = await tx
                    .update(liftingUserProgram)
                    .set({ ...rest, updatedAt })
                    .where(
                        and(
                            eq(liftingUserProgram.id, id),
                            eq(liftingUserProgram.userId, ctx.userId),
                            from &&
                                and(
                                    eq(liftingUserProgram.currentDay, from.day),
                                    eq(
                                        liftingUserProgram.currentWeek,
                                        from.week,
                                    ),
                                ),
                        ),
                    )
                    .returning({ id: liftingUserProgram.id });
                if (updated === undefined) {
                    throw new TRPCError({
                        code: from === undefined ? 'NOT_FOUND' : 'CONFLICT',
                        message: errorText(
                            from === undefined
                                ? 'lifting.enrollmentNotFound'
                                : 'lifting.programMoved',
                        ),
                    });
                }
                if (rest.status === USER_PROGRAM_STATUS.ACTIVE) {
                    await tx
                        .update(liftingUserProgram)
                        .set({ status: USER_PROGRAM_STATUS.PAUSED, updatedAt })
                        .where(
                            and(
                                isActiveFor(ctx.userId),
                                ne(liftingUserProgram.id, id),
                            ),
                        );
                }
                return { ok: true };
            }),
        ),
});

function isActiveFor(userId: string) {
    return and(
        eq(liftingUserProgram.userId, userId),
        eq(liftingUserProgram.status, USER_PROGRAM_STATUS.ACTIVE),
    );
}
