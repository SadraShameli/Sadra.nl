import { desc, eq, sql } from 'drizzle-orm';
import 'server-only';

import {
    JournalDetail,
    type JournalEntry,
    type JournalWindow,
    type TradeSummary,
} from '~/lib/trading/JournalEntry';
import { type PlanText, shownWindows } from '~/lib/trading/planText';
import {
    readExecutionDeviations,
    readJournalAnswers,
    readPlanWindows,
} from '~/lib/trading/readStoredRecords';
import { MENTAL_FLAGS } from '~/lib/trading/types';
import { db, tradeAssessments } from '~/server/db';

const SUMMARY_COLUMNS = {
    actualRiskTaken: tradeAssessments.actualRiskTaken,
    createdAt: tradeAssessments.createdAt,
    executionDeviations: tradeAssessments.executionDeviations,
    followedPlan: tradeAssessments.followedPlan,
    grade: tradeAssessments.grade,
    id: tradeAssessments.id,
    outcome: tradeAssessments.outcome,
    outcomeNotes: tradeAssessments.outcomeNotes,
    outcomeR: tradeAssessments.outcomeR,
    planId: tradeAssessments.planId,
    score: tradeAssessments.score,
};

const JOURNAL_COLUMNS = {
    ...SUMMARY_COLUMNS,
    context: sql<unknown>`${tradeAssessments.answers} -> 'context'`.as(
        'context',
    ),
    finals: sql<unknown>`${tradeAssessments.answers} -> 'finals'`.as('finals'),
    mental: sql<unknown>`${tradeAssessments.answers} -> 'mental'`.as('mental'),
    state: sql<unknown>`${tradeAssessments.answers} -> 'state'`.as('state'),
    windows: sql<unknown>`${tradeAssessments.planSnapshot} -> 'windows'`.as(
        'windows',
    ),
};

export interface Journal {
    readonly history: JournalEntry[];
    readonly windows: JournalWindow[];
}

export async function loadJournal(
    text: PlanText,
    userId: string,
): Promise<Journal> {
    const rows = await db
        .select(JOURNAL_COLUMNS)
        .from(tradeAssessments)
        .where(eq(tradeAssessments.userId, userId))
        .orderBy(desc(tradeAssessments.createdAt));
    const labels = new Map<string, string>();
    const history = rows.map(
        ({ context, finals, mental, state, windows, ...row }): JournalEntry => {
            const answers = readJournalAnswers({
                context,
                finals,
                mental,
                state,
            });
            const planWindows = shownWindows(text, readPlanWindows(windows));
            for (const { id, label } of planWindows)
                if (!labels.has(id)) labels.set(id, label);
            const windowId = answers.context?.windowId ?? null;
            const windowLabel =
                planWindows.find(({ id }) => id === windowId)?.label ?? null;
            const isWindowUnreadable =
                answers.context === null ||
                (windowId !== null && windowLabel === null);
            return {
                ...summaryOf(row),
                mentalFlags: MENTAL_FLAGS.filter(
                    (flag) => answers.mental?.[flag] === true,
                ),
                notes: answers.finals?.notes ?? '',
                setupType: answers.state?.setupType ?? null,
                unreadable: [
                    ...(answers.mental === null ? [JournalDetail.Mental] : []),
                    ...(answers.finals === null ? [JournalDetail.Notes] : []),
                    ...(isWindowUnreadable ? [JournalDetail.Window] : []),
                ],
                windowId,
                windowLabel,
            };
        },
    );
    return {
        history,
        windows: [...labels].map(([id, label]) => ({ id, label })),
    };
}

export async function loadRecentTrades(
    userId: string,
    limit: number,
): Promise<TradeSummary[]> {
    const rows = await db
        .select(SUMMARY_COLUMNS)
        .from(tradeAssessments)
        .where(eq(tradeAssessments.userId, userId))
        .orderBy(desc(tradeAssessments.createdAt))
        .limit(limit);
    return rows.map((row) => summaryOf(row));
}

function summaryOf(
    row: Omit<TradeSummary, 'executionDeviations'> & {
        readonly executionDeviations: unknown;
    },
): TradeSummary {
    return {
        ...row,
        executionDeviations: readExecutionDeviations(row.executionDeviations),
    };
}
