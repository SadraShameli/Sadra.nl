'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState, useTransition } from 'react';

import { DefaultedPlanNotice } from '~/components/DefaultedPlanNotice';
import { PendingPage } from '~/components/PendingPage';
import { reportActionFailure } from '~/components/reportActionFailure';
import { useLateWindow } from '~/components/useLateWindow';
import { pageOwner } from '~/lib/auth/pageOwner';
import { answerOf } from '~/lib/auth/refusedLogin';
import { useText } from '~/lib/i18n/useText';
import { deleteAllAssessments, deleteAssessment } from '~/lib/trading/actions';
import { type GradeTallies, outcomeTally } from '~/lib/trading/analytics';
import { DEFAULT_PLAN } from '~/lib/trading/defaults';
import type { TradeSummary } from '~/lib/trading/JournalEntry';
import type {
    Answers,
    AssessmentResult,
    TradingPlanRow,
} from '~/lib/trading/types';

import { ActivePlanRow } from './ActivePlanRow';
import { AnalysisReport, type ReportPlan } from './AnalysisReport';
import { HistoryPanel } from './HistoryPanel';
import { useTradeDetails } from './journal/useTradeDetails';
import { useShownTrades } from './useShownTrades';
import { useTradesChanged } from './useTradesChanged';
import { WizardStepper } from './WizardStepper';

const NO_OUTCOMES = outcomeTally([]);

const PENDING_PLAN: TradingPlanRow = {
    config: DEFAULT_PLAN,
    createdAt: new Date(0),
    id: '',
    isActive: true,
    name: '',
    sortOrder: 0,
    updatedAt: new Date(0),
    userId: '',
};

enum ChecklistStage {
    Answering = 'answering',
    Graded = 'graded',
}

type ChecklistState =
    | {
          readonly answers: Answers;
          readonly plan: ReportPlan;
          readonly result: AssessmentResult;
          readonly savedId: null | string;
          readonly stage: ChecklistStage.Graded;
      }
    | {
          readonly answers: Answers | null;
          readonly stage: ChecklistStage.Answering;
      };

const NEW_CHECKLIST: ChecklistState = {
    answers: null,
    stage: ChecklistStage.Answering,
};

async function loadDetailDialog() {
    const dialog = await import('./journal/AssessmentDetailDialog');
    return dialog.AssessmentDetailDialog;
}

export function ChecklistShell({
    activePlan,
    gradeTallies,
    history,
    historyTotal,
    plans,
}: {
    readonly activePlan: TradingPlanRow;
    readonly gradeTallies: GradeTallies;
    readonly history: readonly TradeSummary[];
    readonly historyTotal: number;
    readonly plans: readonly TradingPlanRow[];
}) {
    const { t } = useText('tradeChecklist');
    const [checklist, setChecklist] = useState(NEW_CHECKLIST);
    const [openedId, setOpenedId] = useState<null | string>(null);
    const [, startDelete] = useTransition();
    const {
        change: changeTrades,
        shown,
        showOutcome,
    } = useShownTrades({ history, total: historyTotal });
    const queryClient = useQueryClient();
    const detailsOf = useTradeDetails();
    const tellTradesChanged = useTradesChanged();
    const opened = history.find(({ id }) => id === openedId) ?? null;
    const DetailDialog = useLateWindow(loadDetailDialog, opened !== null, () =>
        setOpenedId(null),
    );

    const handleDelete = (id: string) => {
        startDelete(async () => {
            changeTrades((trades) => ({
                history: trades.history.filter((trade) => trade.id !== id),
                total: trades.total - 1,
            }));
            try {
                await answerOf(deleteAssessment({ id }, pageOwner()));
                tellTradesChanged();
                setChecklist((current) =>
                    current.stage === ChecklistStage.Graded &&
                    current.savedId === id
                        ? NEW_CHECKLIST
                        : current,
                );
            } catch (error) {
                reportActionFailure(error, t('history.deleteFailed'));
            }
        });
    };

    const handleDeleteAll = () => {
        startDelete(async () => {
            changeTrades(() => ({ history: [], total: 0 }));
            try {
                await answerOf(deleteAllAssessments(pageOwner()));
                tellTradesChanged();
                setChecklist((current) =>
                    current.stage === ChecklistStage.Graded &&
                    current.savedId !== null
                        ? NEW_CHECKLIST
                        : current,
                );
            } catch (error) {
                reportActionFailure(error, t('history.deleteAllFailed'));
            }
        });
    };

    const recent = (
        <HistoryPanel
            history={shown.history}
            onDelete={handleDelete}
            onDeleteAll={handleDeleteAll}
            onIntent={({ id }) =>
                void queryClient.prefetchQuery(detailsOf(id))
            }
            onSelect={({ id }) => setOpenedId(id)}
            total={shown.total}
        />
    );

    return (
        <div className="app-trade-checklist__hub flex flex-col gap-6">
            <ActivePlanRow activePlan={activePlan} plans={plans} />
            <DefaultedPlanNotice plan={activePlan} />
            {checklist.stage === ChecklistStage.Answering ? (
                <WizardStepper
                    aside={recent}
                    initialAnswers={checklist.answers}
                    key={activePlan.id}
                    onSubmit={(answers, result) =>
                        setChecklist({
                            answers,
                            plan: activePlan,
                            result,
                            savedId: null,
                            stage: ChecklistStage.Graded,
                        })
                    }
                    plan={activePlan}
                />
            ) : (
                <AnalysisReport
                    answers={checklist.answers}
                    aside={recent}
                    comparable={
                        gradeTallies[checklist.result.grade] ?? NO_OUTCOMES
                    }
                    history={history}
                    onChangeAnswers={() =>
                        setChecklist({
                            answers: checklist.answers,
                            stage: ChecklistStage.Answering,
                        })
                    }
                    onOutcome={showOutcome}
                    onRestart={() => setChecklist(NEW_CHECKLIST)}
                    onSaved={(savedId) =>
                        setChecklist((current) =>
                            current.stage === ChecklistStage.Graded
                                ? { ...current, savedId }
                                : current,
                        )
                    }
                    plan={checklist.plan}
                    result={checklist.result}
                    savedId={checklist.savedId}
                />
            )}
            {DetailDialog !== null && (
                <DetailDialog
                    onClose={() => setOpenedId(null)}
                    onOutcome={showOutcome}
                    planName={
                        plans.find(({ id }) => id === opened?.planId)?.name ??
                        t('history.unlistedPlan')
                    }
                    stored={opened}
                    trade={
                        shown.history.find(({ id }) => id === openedId) ?? null
                    }
                />
            )}
        </div>
    );
}

export function PendingChecklist() {
    return (
        <PendingPage>
            <ChecklistShell
                activePlan={PENDING_PLAN}
                gradeTallies={{}}
                history={[]}
                historyTotal={0}
                plans={[]}
            />
        </PendingPage>
    );
}
