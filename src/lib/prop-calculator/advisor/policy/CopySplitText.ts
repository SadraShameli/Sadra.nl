import type { EngineText } from '~/lib/prop-calculator/EngineText';

import { type DayStopRule, DayStopRuleKind } from '~/lib/prop-calculator/core';

import type { CopySplitBasis } from './CopySplit';

import { CopySplitFundedSource } from './CopySplitKind';

export function copySplitBasisLines(
    text: EngineText,
    basis: CopySplitBasis,
): readonly string[] {
    const { format, t } = text;
    return [
        t('advisor.copySplit.strategy', {
            days: format.exact(basis.fundedHorizonDays),
            rr: format.exact(basis.rr),
            winrate: format.number(basis.winrate * 100, 0),
        }),
        fundedRiskLine(text, basis),
        t('advisor.copySplit.fundedStrategy', {
            rr: format.exact(basis.fundedRr),
            trades: format.exact(basis.fundedTradesPerDay),
        }),
        payoutLine(text, basis),
        ...dayStopBasisLines(text, basis),
        basis.measuredRebuyLagDays === null
            ? t('advisor.copySplit.rebuyLagZero')
            : t('advisor.copySplit.rebuyLagMeasured', {
                  days: format.exact(basis.measuredRebuyLagDays),
              }),
        ...(basis.isLifetimeCapUnchecked
            ? [t('advisor.copySplit.lifetimeCapNotChecked')]
            : []),
        ...(basis.isSizedInContracts
            ? []
            : [t('advisor.copySplit.noPositionSizing')]),
        t('advisor.copySplit.sameTrades'),
    ];
}

function dayStopBasisLines(
    text: EngineText,
    { evalStop, fundedSource, fundedStop }: CopySplitBasis,
): readonly string[] {
    const { format, t } = text;
    const stop = dayStopText(text, fundedStop);
    const fundedLine = t(
        fundedSource === CopySplitFundedSource.UserRulebook
            ? 'advisor.copySplit.fundedStopOwn'
            : 'advisor.copySplit.fundedStopDefault',
        { stop },
    );
    if (evalStop?.kind === DayStopRuleKind.AfterTarget) {
        return [
            t('advisor.copySplit.afterTargetDayCap', {
                amount: format.currency(evalStop.dollars),
                fundedStop: fundedLine,
            }),
        ];
    }
    return evalStop === null || evalStop.kind === DayStopRuleKind.None
        ? [fundedLine]
        : [
              t('advisor.copySplit.evalStop', {
                  stop: dayStopText(text, evalStop),
              }),
              fundedLine,
          ];
}

function dayStopText({ format, t }: EngineText, rule: DayStopRule): string {
    switch (rule.kind) {
        case DayStopRuleKind.AfterKLosses: {
            return t('advisor.copySplit.dayStop.afterLosses', {
                count: format.exact(rule.k),
            });
        }
        case DayStopRuleKind.AfterTarget: {
            return t('advisor.copySplit.dayStop.afterTarget', {
                amount: format.currency(rule.dollars),
            });
        }
        case DayStopRuleKind.DayGreen: {
            return t('advisor.copySplit.dayStop.dayGreen');
        }
        case DayStopRuleKind.FirstWin: {
            return t('advisor.copySplit.dayStop.firstWin');
        }
        case DayStopRuleKind.None: {
            return t('advisor.copySplit.dayStop.none');
        }
    }
}

function fundedRiskLine(
    { format, t }: EngineText,
    { fundedRisk, isFundedRiskGiven }: CopySplitBasis,
): string {
    const amount = format.currency(fundedRisk);
    return t(
        isFundedRiskGiven
            ? 'advisor.copySplit.fundedRiskGiven'
            : 'advisor.copySplit.fundedRiskFixed',
        { amount },
    );
}

function payoutLine(
    { format, t }: EngineText,
    { payoutRequest, retainedCushionRequest }: CopySplitBasis,
): string {
    return t('advisor.copySplit.payout', {
        cushion:
            retainedCushionRequest === null
                ? t('advisor.copySplit.cushionAtMinimum')
                : t('advisor.copySplit.cushionRequest', {
                      amount: format.currency(retainedCushionRequest),
                  }),
        request:
            payoutRequest === null
                ? t('advisor.copySplit.payoutRequestNotSet')
                : t('advisor.copySplit.payoutRequest', {
                      amount: format.currency(payoutRequest),
                  }),
    });
}
