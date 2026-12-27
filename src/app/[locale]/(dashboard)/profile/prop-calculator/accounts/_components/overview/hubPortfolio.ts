import type { AppRoute } from '~/lib/i18n/AppRoute';
import type { AccountsText } from '~/lib/prop-accounts/core';
import type {
    RulebookParameters,
    SampleThresholds,
} from '~/lib/prop-calculator/advisor';

import {
    AccountTab,
    accountTabRoute,
} from '~/app/[locale]/(dashboard)/profile/prop-calculator/accounts/_components/detail/accountTabs';
import {
    type AccountAlert,
    type AlertCopyGroupRow,
    AlertKind,
    type AlertSnapshotRow,
    AlertSubjectKind,
    FirmKeyKind,
    firmKeyLabel,
    type FirmVerificationDate,
    type LedgerEventRow,
    type LedgerFeeRow,
    type LedgerFirmStatementRow,
    type LedgerRoundRow,
    type LedgerTransferRow,
    NO_ACCOUNT_STATES,
    PortfolioLedger,
    type SetupChecklist,
    setupChecklistOf,
    type SetupMissingItem,
    SetupMissingKind,
    SetupStep,
    type SetupStepResult,
    SetupStepStatus,
} from '~/lib/prop-accounts';
import {
    bankrollOf,
    pooledAttemptCostCentsOf,
    REALIZED_LOSS_RISK_SEED,
    type RealizedLossRisk,
    realizedLossRisk,
    TO_FIRST_PAYOUT_FALLBACK_DAYS,
} from '~/lib/prop-accounts/bankroll';
import { routes } from '~/lib/site/routes';

import type { OverviewText } from './OverviewText';

import { overviewSectionHref, OverviewSectionId } from './overviewSections';
import {
    alertInputsOf,
    availableCentsOf,
    portfolioAlerts,
    reconciliationExtrasOfLedger,
} from './portfolioAlerts';
import {
    accountStatesForRows,
    ledgerOrDateFailure,
    type OverviewAccountRow,
    type OverviewDecisionRow,
    type OverviewPayoutRow,
    OverviewSectionStatus,
    type OverviewSnapshotRow,
} from './portfolioLoad';
import { feeKindLabel } from './recordLabels';

export enum SetupRowStatus {
    Done = 'done',
    Failed = 'failed',
    Missing = 'missing',
    NotApplicable = 'not-applicable',
    NotChecked = 'not-checked',
}

export interface HubPortfolio {
    readonly alertCount: number;
    readonly setup: null | SetupChecklistCardModel;
}

export interface SetupChecklistCardModel {
    readonly doneCount: number;
    readonly isComplete: boolean;
    readonly isCounting: boolean;
    readonly steps: readonly SetupStepRow[];
    readonly totalSteps: number;
}

interface HubPortfolioInputs {
    readonly accounts: readonly OverviewAccountRow[];
    readonly copyGroups: readonly AlertCopyGroupRow[];
    readonly decisions: readonly OverviewDecisionRow[];
    readonly events: readonly LedgerEventRow[] | undefined;
    readonly fees: readonly LedgerFeeRow[];
    readonly firmStatements: readonly LedgerFirmStatementRow[];
    readonly payouts: readonly OverviewPayoutRow[];
    readonly rounds: readonly LedgerRoundRow[];
    readonly rulebook: RulebookParameters;
    readonly snapshots: readonly OverviewSnapshotRow[];
    readonly today: string;
    readonly transfers: readonly LedgerTransferRow[];
    readonly userId: string;
}

interface SetupAccountRow {
    readonly href: AppRoute;
    readonly key: string;
    readonly label: string;
    readonly note: null | string;
}

interface SetupEngineState {
    readonly expectedValueFailure: null | string;
    readonly isCounting: boolean;
}

interface SetupItemRow {
    readonly href: AppRoute;
    readonly key: string;
    readonly label: string;
}

interface SetupStepRow {
    readonly accounts: readonly SetupAccountRow[];
    readonly actionLabel: string;
    readonly detail: null | string;
    readonly href: AppRoute;
    readonly items: readonly SetupItemRow[];
    readonly key: SetupStep;
    readonly label: string;
    readonly status: SetupRowStatus;
    readonly statusLabel: string;
}

const REALIZED_LOSS_RISK_DRAWS = 2000;

const EXPECTED_NET_SECTION_HREF = overviewSectionHref(
    OverviewSectionId.ExpectedNet,
);

const SETUP_STEP_HREF: Readonly<Record<SetupStep, AppRoute>> = {
    [SetupStep.BudgetSet]: routes.propCalculator.accounts.ledger,
    [SetupStep.CostsEntered]: routes.propCalculator.accounts.ledger,
    [SetupStep.ExpectedValueComputed]: EXPECTED_NET_SECTION_HREF,
    [SetupStep.FirmRulesVerified]: routes.propCalculator.rules,
    [SetupStep.StagesCaptured]: routes.propCalculator.accounts.review,
};

const SETUP_ROW_STATUS: Readonly<Record<SetupStepStatus, SetupRowStatus>> = {
    [SetupStepStatus.Done]: SetupRowStatus.Done,
    [SetupStepStatus.Missing]: SetupRowStatus.Missing,
    [SetupStepStatus.NotApplicable]: SetupRowStatus.NotApplicable,
    [SetupStepStatus.NotChecked]: SetupRowStatus.NotChecked,
};

const HUB_SETUP_ENGINE: SetupEngineState = {
    expectedValueFailure: null,
    isCounting: false,
};

export function hubPortfolioOf(
    text: OverviewText,
    accountsText: AccountsText,
    inputs: HubPortfolioInputs,
): HubPortfolio {
    const { events, today, userId } = inputs;
    const accountStates =
        events === undefined
            ? NO_ACCOUNT_STATES
            : accountStatesForRows(
                  userId,
                  today,
                  inputs.accounts,
                  events,
                  inputs.payouts,
                  inputs.snapshots,
                  inputs.rulebook.live.cushionPercent,
              );
    const computed =
        events === undefined
            ? null
            : ledgerOrDateFailure(() => {
                  const ledger = PortfolioLedger.fromRows(userId, {
                      accounts: inputs.accounts,
                      events,
                      fees: inputs.fees,
                      firmStatements: inputs.firmStatements,
                      payouts: inputs.payouts,
                      rounds: inputs.rounds,
                      transfers: inputs.transfers,
                  });
                  const { lossRiskThreshold } = inputs.rulebook.bankroll;
                  return {
                      available: availableCentsOf(ledger, today),
                      ledger,
                      realizedLossRisk:
                          lossRiskThreshold === null
                              ? null
                              : realizedLossRiskOf(
                                    ledger,
                                    today,
                                    lossRiskThreshold,
                                    inputs.rulebook.samples,
                                ),
                  };
              });
    const ledgerFigures =
        computed?.kind === OverviewSectionStatus.Ready ? computed.value : null;
    const alerts = portfolioAlerts(
        alertInputsOf(
            {
                accounts: inputs.accounts,
                copyGroups: inputs.copyGroups,
                payouts: inputs.payouts,
                rulebook: inputs.rulebook,
                snapshots: inputs.snapshots,
            },
            today,
            accountStates,
            null,
            ledgerFigures?.realizedLossRisk ?? null,
            events,
            {
                availableBankrollCents: ledgerFigures?.available ?? null,
                decisions: inputs.decisions,
                ...(ledgerFigures !== null &&
                    reconciliationExtrasOfLedger(ledgerFigures.ledger)),
            },
        ),
    );
    return {
        alertCount: alerts.length,
        setup:
            ledgerFigures === null
                ? null
                : hubSetupCardOf(
                      text,
                      accountsText,
                      setupChecklistOf({
                          expectedValuePlanSerials: null,
                          ledger: ledgerFigures.ledger,
                          rulebook: inputs.rulebook,
                          staleSnapshotNotes: staleSnapshotNotesOf(
                              text,
                              alerts,
                              inputs.snapshots,
                          ),
                      }),
                  ),
    };
}

export function realizedLossRiskOf(
    ledger: PortfolioLedger,
    today: string,
    lossRiskThreshold: null | number,
    sampleThresholds: SampleThresholds,
): null | RealizedLossRisk {
    const attemptCostCents = pooledAttemptCostCentsOf(ledger);
    if (attemptCostCents === null || attemptCostCents <= 0) return null;
    return realizedLossRisk({
        asOfDate: today,
        attemptCostCents,
        availableCents: bankrollOf(ledger, today).availableCents,
        draws: REALIZED_LOSS_RISK_DRAWS,
        ledger,
        lossRiskThreshold,
        sampleThresholds,
        seed: REALIZED_LOSS_RISK_SEED,
        toFirstPayoutFallbackDays: TO_FIRST_PAYOUT_FALLBACK_DAYS,
    });
}

export function setupChecklistCardOf(
    text: OverviewText,
    accountsText: AccountsText,
    checklist: SetupChecklist,
    engine: SetupEngineState,
): SetupChecklistCardModel {
    return {
        doneCount: checklist.doneCount,
        isComplete: checklist.isComplete,
        isCounting: engine.isCounting,
        steps: checklist.steps.map((result) => {
            const status = setupRowStatusOf(
                result,
                engine.expectedValueFailure,
            );
            return {
                accounts: result.missing.flatMap((item) =>
                    setupAccountRows(accountsText, item),
                ),
                actionLabel: text.t(`setup.action.${result.step}`),
                detail: setupStepDetail(
                    text,
                    accountsText,
                    result,
                    status === SetupRowStatus.Failed
                        ? engine.expectedValueFailure
                        : null,
                ),
                href: SETUP_STEP_HREF[result.step],
                items: result.missing.flatMap((item) =>
                    setupItemRows(text, item),
                ),
                key: result.step,
                label: text.t(
                    status === SetupRowStatus.Done
                        ? `setup.step.${result.step}`
                        : `setup.task.${result.step}`,
                ),
                status,
                statusLabel: text.t(`setup.status.${status}`),
            };
        }),
        totalSteps: checklist.steps.length,
    };
}

export function staleSnapshotNotesOf(
    text: OverviewText,
    alerts: readonly AccountAlert[],
    snapshots: readonly Pick<AlertSnapshotRow, 'accountId' | 'asOf'>[],
): ReadonlyMap<string, string> {
    const latestOn = new Map<string, string>();
    for (const snapshot of snapshots) {
        const known = latestOn.get(snapshot.accountId);
        if (known === undefined || snapshot.asOf > known) {
            latestOn.set(snapshot.accountId, snapshot.asOf);
        }
    }
    return new Map(
        alerts.flatMap((alert): (readonly [string, string])[] => {
            if (
                alert.kind !== AlertKind.StaleSnapshot ||
                alert.subject.kind !== AlertSubjectKind.Account
            ) {
                return [];
            }
            const asOf = latestOn.get(alert.subject.accountId);
            return [
                [
                    alert.subject.accountId,
                    asOf === undefined
                        ? text.t('setup.noBalance')
                        : text.t('setup.lastBalance', {
                              date: text.format.date(asOf),
                          }),
                ],
            ];
        }),
    );
}

function firmDateText(
    text: OverviewText,
    accountsText: AccountsText,
    entry: FirmVerificationDate,
): string {
    const label = firmKeyLabel(
        accountsText,
        { firmId: entry.firmId, kind: FirmKeyKind.Modeled },
        [],
    );
    return text.t('setup.detail.firmVerifiedOn', {
        date: text.format.date(entry.verifiedOn),
        firm: label,
    });
}

function hubSetupCardOf(
    text: OverviewText,
    accountsText: AccountsText,
    checklist: SetupChecklist,
): SetupChecklistCardModel {
    const card = setupChecklistCardOf(
        text,
        accountsText,
        checklist,
        HUB_SETUP_ENGINE,
    );
    const steps = card.steps.filter(
        (step) => step.status !== SetupRowStatus.NotChecked,
    );
    return {
        ...card,
        isComplete:
            steps.every((step) => step.status !== SetupRowStatus.Missing) &&
            steps.some(
                (step) =>
                    step.key !== SetupStep.BudgetSet &&
                    step.status === SetupRowStatus.Done,
            ),
        steps,
        totalSteps: steps.length,
    };
}

function setupAccountRows(
    accountsText: AccountsText,
    item: SetupMissingItem,
): readonly SetupAccountRow[] {
    return item.kind === SetupMissingKind.Account
        ? [
              {
                  href: accountTabRoute(
                      item.accountId,
                      item.missingFee === null
                          ? AccountTab.Balances
                          : AccountTab.Money,
                  ),
                  key: item.accountId,
                  label: item.label,
                  note:
                      item.missingFee === null
                          ? item.note
                          : feeKindLabel(accountsText, item.missingFee),
              },
          ]
        : [];
}

function setupItemRows(
    { format }: OverviewText,
    item: SetupMissingItem,
): readonly SetupItemRow[] {
    switch (item.kind) {
        case SetupMissingKind.Account:
        case SetupMissingKind.Bankroll: {
            return [];
        }
        case SetupMissingKind.Firm: {
            return [
                {
                    href: routes.propCalculator.rules,
                    key: item.firmId,
                    label: item.label,
                },
            ];
        }
        case SetupMissingKind.Plan: {
            return [
                {
                    href: EXPECTED_NET_SECTION_HREF,
                    key: item.planSerial,
                    label: format.planName(item.label),
                },
            ];
        }
    }
}

function setupRowStatusOf(
    result: SetupStepResult,
    expectedValueFailure: null | string,
): SetupRowStatus {
    return expectedValueFailure !== null &&
        result.step === SetupStep.ExpectedValueComputed &&
        result.status === SetupStepStatus.NotChecked
        ? SetupRowStatus.Failed
        : SETUP_ROW_STATUS[result.status];
}

function setupStepDetail(
    text: OverviewText,
    accountsText: AccountsText,
    result: SetupStepResult,
    failure: null | string,
): null | string {
    const { status } = result;
    switch (result.step) {
        case SetupStep.BudgetSet: {
            return status === SetupStepStatus.Missing
                ? text.t('setup.detail.budgetMissing')
                : null;
        }
        case SetupStep.CostsEntered: {
            return status === SetupStepStatus.Missing
                ? text.t('setup.detail.costsMissing')
                : null;
        }
        case SetupStep.ExpectedValueComputed: {
            if (status === SetupStepStatus.Missing) {
                return text.t('setup.detail.expectedValueMissing');
            }
            if (failure !== null) {
                return text.t('setup.detail.expectedValueFailed', {
                    error: failure,
                });
            }
            return status === SetupStepStatus.NotChecked
                ? text.t('setup.detail.expectedValuePending')
                : null;
        }
        case SetupStep.FirmRulesVerified: {
            if (status === SetupStepStatus.Done) {
                return text.t('setup.detail.firmsVerified', {
                    firms: result.firmDates
                        .map((entry) => firmDateText(text, accountsText, entry))
                        .join(', '),
                });
            }
            return status === SetupStepStatus.Missing
                ? text.t('setup.detail.firmsMissing')
                : null;
        }
        case SetupStep.StagesCaptured: {
            return status === SetupStepStatus.Missing
                ? text.t('setup.detail.stagesMissing')
                : null;
        }
    }
}
