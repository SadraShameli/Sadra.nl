'use client';

import { useQuery } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Fragment, type ReactNode, useState } from 'react';

import { recommendationLabel } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/AssessmentBadges';
import {
    ComponentScoreMeter,
    ComponentScoresNotScored,
    hasScoredComponents,
} from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/ComponentScores';
import { OutcomeDialog } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/OutcomeDialog';
import {
    ReasonKind,
    ReasonList,
} from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/ReasonListPanel';
import type { ShowOutcome } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/useShownTrades';
import { LoadedContent } from '~/components/LoadedContent';
import { LoadingStatus } from '~/components/LoadingStatus';
import { PanelSubheading } from '~/components/PanelSubheading';
import { StatusRow, StatusTone } from '~/components/StatusRow';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import { Separator } from '~/components/ui/separator';
import { SkeletonText } from '~/components/ui/skeleton';
import { useOnLeave } from '~/components/useOnLeave';
import type { TextContext } from '~/lib/i18n/Translator';
import { useText } from '~/lib/i18n/useText';
import { readAssessmentText } from '~/lib/trading/AssessmentText';
import { weightCategories } from '~/lib/trading/defaults';
import { explainedResult } from '~/lib/trading/explainedResult';
import type { TradeSummary } from '~/lib/trading/JournalEntry';
import { shownAssessment } from '~/lib/trading/planText';
import { planDateTime } from '~/lib/trading/planTime';
import {
    type AssessmentDetails,
    hasUnreadableDetails,
} from '~/lib/trading/storedAssessment';
import { MENTAL_FLAGS } from '~/lib/trading/types';
import { cn } from '~/lib/utilities';

import { useTradeDetails } from './useTradeDetails';

const PENDING_LINE_WIDTHS = ['w-40', 'w-full', 'w-5/6', 'w-2/3'] as const;

interface AssessmentDetailDialogProperties {
    readonly onClose: () => void;
    readonly onOutcome: ShowOutcome;
    readonly planName?: string | undefined;
    readonly stored: null | TradeSummary;
    readonly trade: null | TradeSummary;
}

interface DialogSection {
    readonly content: ReactNode;
    readonly key: string;
    readonly title: string;
}

export function AssessmentDetailDialog({
    stored,
    trade,
    ...properties
}: AssessmentDetailDialogProperties) {
    return (
        stored !== null &&
        trade !== null && (
            <OpenedTrade {...properties} stored={stored} trade={trade} />
        )
    );
}

function detailSections(
    { format, t }: TextContext<'tradeChecklist'>,
    trade: TradeSummary,
    details: AssessmentDetails,
): DialogSection[] {
    const { answers } = details;
    const result = explainedResult(details);
    const isPartial = hasUnreadableDetails(details);
    const isScored = hasScoredComponents(result.componentScores);
    const isRuledOut = !isScored && result.redFlags.length > 0;
    const deviations = trade.executionDeviations ?? [];
    const mentalFlags = MENTAL_FLAGS.filter(
        (flag) => answers.mental?.[flag] === true,
    );
    const plannedRisk = plannedRiskOf(details);
    const hasExecution =
        plannedRisk !== null ||
        trade.actualRiskTaken !== null ||
        trade.followedPlan !== null ||
        deviations.length > 0;

    return [
        ...(answers.finals?.notes
            ? [
                  {
                      content: (
                          <p
                              className="m-0 text-sm whitespace-pre-wrap text-muted-foreground"
                              dir="auto"
                          >
                              {answers.finals.notes}
                          </p>
                      ),
                      key: 'notes',
                      title: t('shared.notes'),
                  },
              ]
            : []),
        ...(hasExecution
            ? [
                  {
                      content: (
                          <>
                              {plannedRisk !== null && (
                                  <p className="m-0 text-sm">
                                      {t('report.normalRisk', {
                                          risk: format.wholeOrCentsCurrency(
                                              plannedRisk,
                                          ),
                                      })}
                                  </p>
                              )}
                              {trade.actualRiskTaken !== null && (
                                  <p className="m-0 text-sm">
                                      {t('journal.risked', {
                                          amount: format.wholeOrCentsCurrency(
                                              trade.actualRiskTaken,
                                          ),
                                      })}
                                  </p>
                              )}
                              {trade.followedPlan !== null && (
                                  <p className="m-0 flex items-center gap-1.5 text-sm">
                                      {trade.followedPlan ? (
                                          <Check
                                              aria-hidden
                                              className="size-4 text-ink-muted"
                                          />
                                      ) : (
                                          <X
                                              aria-hidden
                                              className="size-4 text-ink-muted"
                                          />
                                      )}
                                      {t(
                                          trade.followedPlan
                                              ? 'analytics.followedPlan'
                                              : 'journal.deviatedFromPlan',
                                      )}
                                  </p>
                              )}
                              {deviations.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                      {deviations.map((d) => (
                                          <Badge key={d}>
                                              {t(`labels.deviations.${d}`)}
                                          </Badge>
                                      ))}
                                  </div>
                              )}
                          </>
                      ),
                      key: 'execution',
                      title: t('journal.execution'),
                  },
              ]
            : []),
        ...(!isScored && (isPartial || isRuledOut)
            ? []
            : [
                  {
                      content: isScored ? (
                          <div className="grid gap-x-6 gap-y-3 md:grid-cols-2">
                              {weightCategories({ t }).map(({ key, label }) => {
                                  const score = result.componentScores[key];
                                  return (
                                      score && (
                                          <div
                                              className="flex flex-col gap-1.5"
                                              key={key}
                                          >
                                              <ComponentScoreMeter
                                                  label={label}
                                                  score={score}
                                              />
                                              <p className="m-0 text-xs text-pretty text-muted-foreground">
                                                  {readAssessmentText(
                                                      { t },
                                                      score.note,
                                                  )}
                                              </p>
                                          </div>
                                      )
                                  );
                              })}
                          </div>
                      ) : (
                          <ComponentScoresNotScored />
                      ),
                      key: 'components',
                      title: t('journal.componentScores'),
                  },
              ]),
        ...reasonSection(
            ReasonKind.Warning,
            t('journal.redFlags'),
            result.redFlags,
        ),
        ...(isRuledOut && mentalFlags.length > 0
            ? [
                  {
                      content: (
                          <p className="m-0 text-sm">
                              {mentalFlags
                                  .map((flag) =>
                                      t(`labels.mentalFlags.${flag}`),
                                  )
                                  .join(', ')}
                          </p>
                      ),
                      key: 'mental',
                      title: t('journal.mentalFlags'),
                  },
              ]
            : []),
        ...reasonSection(
            ReasonKind.Strength,
            t('journal.strengths'),
            result.strengths,
        ),
        ...reasonSection(
            ReasonKind.Weakness,
            t('journal.weaknesses'),
            isRuledOut ? [] : result.weaknesses,
        ),
        ...reasonSection(
            ReasonKind.Improvement,
            t('report.improvements'),
            'improvements' in result ? result.improvements : [],
        ),
    ];
}

function OpenedTrade({
    onClose,
    onOutcome,
    planName,
    stored,
    trade,
}: Omit<AssessmentDetailDialogProperties, 'stored' | 'trade'> & {
    readonly stored: TradeSummary;
    readonly trade: TradeSummary;
}) {
    const text = useText('tradeChecklist');
    const { format, t } = text;
    const statusText = useTranslations('common.status');
    const [isOutcomeOpen, setIsOutcomeOpen] = useState(false);
    useOnLeave(() => setIsOutcomeOpen(false));
    const query = useQuery(useTradeDetails()(trade.id));
    const details =
        query.data === undefined
            ? undefined
            : shownAssessment(text, query.data);
    const context = details?.answers.context;
    const windowLabel = details?.planSnapshot.windows.find(
        ({ id }) => id === context?.windowId,
    )?.label;
    const sections = [
        outcomeSection(text, trade),
        ...(details === undefined ? [] : detailSections(text, trade, details)),
    ];

    return (
        <Dialog onOpenChange={(open) => !open && onClose()} open>
            <DialogContent
                className={cn(
                    'app-trade-checklist__assessment-dialog',
                    'sm:max-w-2xl',
                )}
            >
                <DialogHeader>
                    <DialogTitle className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
                        <span className="font-serif text-3xl">
                            {trade.grade}
                        </span>
                        <span className="text-sm text-muted-foreground tabular-nums">
                            {format.score(trade.score)}
                        </span>
                        {!(details === undefined && query.isError) && (
                            <Badge>
                                {details === undefined ? (
                                    <SkeletonText className="w-16" />
                                ) : (
                                    recommendationLabel(
                                        t,
                                        details.recommendation,
                                    )
                                )}
                            </Badge>
                        )}
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                        {planDateTime(format, trade.createdAt)}
                        {windowLabel && (
                            <>
                                {' · '}
                                <bdi>{windowLabel}</bdi>
                            </>
                        )}
                        {context &&
                            ` · ${t(`labels.accountTypes.${context.accountType}`)}`}
                        {planName !== undefined && (
                            <>
                                {' · '}
                                <bdi>{planName}</bdi>
                            </>
                        )}
                    </DialogDescription>
                </DialogHeader>

                {details !== undefined && hasUnreadableDetails(details) && (
                    <StatusRow
                        detail={t('journal.partialDetail')}
                        title={t('journal.partialTitle')}
                        tone={StatusTone.Warn}
                    />
                )}
                <div className="flex flex-col gap-4">
                    {sections.map((section, index) => (
                        <Fragment key={section.key}>
                            {index > 0 && <Separator />}
                            <section className="flex flex-col gap-2">
                                <PanelSubheading>
                                    {section.title}
                                </PanelSubheading>
                                {section.content}
                            </section>
                        </Fragment>
                    ))}
                    <LoadedContent noun={t('journal.details')} query={query}>
                        {details === undefined && (
                            <>
                                <Separator />
                                <LoadingStatus>
                                    {statusText('loading')}
                                </LoadingStatus>
                                <div className="flex flex-col gap-3 text-sm">
                                    {PENDING_LINE_WIDTHS.map((width) => (
                                        <SkeletonText
                                            className={width}
                                            key={width}
                                        />
                                    ))}
                                </div>
                            </>
                        )}
                    </LoadedContent>
                </div>
                <DialogFooter>
                    <Button
                        onClick={() => setIsOutcomeOpen(true)}
                        type="button"
                    >
                        {t(
                            trade.outcome === null
                                ? 'report.recordOutcome'
                                : 'journal.editOutcome',
                        )}
                    </Button>
                </DialogFooter>
                <OutcomeDialog
                    assessmentId={trade.id}
                    onOpenChange={setIsOutcomeOpen}
                    onOutcome={onOutcome}
                    open={isOutcomeOpen}
                    saved={stored}
                />
            </DialogContent>
        </Dialog>
    );
}

function outcomeSection(
    { format, t }: TextContext<'tradeChecklist'>,
    trade: TradeSummary,
): DialogSection {
    return {
        content: (
            <>
                <p className="m-0 text-sm">
                    {t(
                        trade.outcome === null
                            ? 'journal.outcomeOpen'
                            : `labels.outcomes.${trade.outcome}`,
                    )}
                    {typeof trade.outcomeR === 'number' &&
                        ` · ${format.r(trade.outcomeR, 1)}`}
                </p>
                {trade.outcomeNotes && (
                    <p
                        className="m-0 text-sm whitespace-pre-wrap text-muted-foreground"
                        dir="auto"
                    >
                        {trade.outcomeNotes}
                    </p>
                )}
            </>
        ),
        key: 'outcome',
        title: t('shared.outcome'),
    };
}

function plannedRiskOf(details: AssessmentDetails): null | number {
    if (hasUnreadableDetails(details)) return null;
    const { evalDollars, fundedDollars } = details.planSnapshot.risk;
    return details.answers.context.accountType === 'funded'
        ? fundedDollars
        : evalDollars;
}

function reasonSection(
    kind: ReasonKind,
    title: string,
    items: readonly string[],
): DialogSection[] {
    return items.length === 0
        ? []
        : [
              {
                  content: <ReasonList items={items} kind={kind} />,
                  key: kind,
                  title,
              },
          ];
}
