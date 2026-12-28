import { TRPCError } from '@trpc/server';
import { and, eq } from 'drizzle-orm';

import { errorText } from '~/lib/i18n/ErrorText';
import { assessmentIdActionSchema } from '~/lib/schemas/trading';
import { readAssessmentDetails } from '~/lib/trading/readStoredRecords';
import { createTRPCRouter, protectedProcedure } from '~/server/api/trpc';
import { tradeAssessments } from '~/server/db';

export const tradingRouter = createTRPCRouter({
    assessment: protectedProcedure
        .input(assessmentIdActionSchema)
        .query(async ({ ctx, input }) => {
            const [stored] = await ctx.db
                .select({
                    answers: tradeAssessments.answers,
                    executionDeviations: tradeAssessments.executionDeviations,
                    planSnapshot: tradeAssessments.planSnapshot,
                    recommendation: tradeAssessments.recommendation,
                    result: tradeAssessments.result,
                })
                .from(tradeAssessments)
                .where(
                    and(
                        eq(tradeAssessments.id, input.id),
                        eq(tradeAssessments.userId, ctx.userId),
                    ),
                )
                .limit(1);
            if (stored === undefined) {
                throw new TRPCError({
                    code: 'NOT_FOUND',
                    message: errorText('trading.tradeNotFound'),
                });
            }
            const { executionDeviations: _deviations, ...details } =
                readAssessmentDetails(stored);
            return { ...details, recommendation: stored.recommendation };
        }),
});
