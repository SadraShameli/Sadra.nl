import {
    type Dollars,
    dollars,
    type FirmAccountPolicy,
    type InstrumentSymbol,
    TradingPhase,
} from '~/lib/prop-calculator/core';

import type { DocumentedSizing } from './DocumentedSizing';
import type { ReconstructedFundedOrEvalAccount } from './ReconstructedAccount';
import type { RulebookParameters } from './Rulebook';

import { createDocumentedRule } from './createDocumentedRule';
import { fundedConsistencyCeiling } from './FundedConsistencyCeiling';
import {
    type LiveTriggerCoverage,
    type LiveTriggerLimits,
    liveTriggerLimitsFor,
    liveTriggerRuleCaps,
} from './PayoutAdvice';
import { NO_PERSONAL_CAPS, type PersonalCaps } from './PersonalCaps';
import { advisorPlaceableMinimum } from './PlaceableMinimum';
import { type RuleContext, ruleContextAt } from './RuleContext';
import { SizingStage } from './SizingStage';

export interface DocumentedSizingOf {
    readonly context: RuleContext;
    readonly liveTriggerCoverage: LiveTriggerCoverage | null;
    readonly sizing: DocumentedSizing;
}

export interface DocumentedSizingOfOptions {
    readonly accountPolicy?: FirmAccountPolicy;
    readonly instrument?: InstrumentSymbol | null;
    readonly paidPayoutsSinceLastLiveAccount?: null | number;
    readonly personalCaps?: PersonalCaps | undefined;
    readonly personalDll?: Dollars | null;
    readonly stopPoints?: number;
}

interface RuleContextOptions {
    readonly instrument: InstrumentSymbol | null;
    readonly liveTriggerLimits: LiveTriggerLimits;
    readonly personalDll: Dollars | null;
    readonly stopPoints: number | undefined;
}

export function documentedSizingOf(
    account: ReconstructedFundedOrEvalAccount,
    rulebook: RulebookParameters,
    options: DocumentedSizingOfOptions = {},
): DocumentedSizingOf {
    const stage = stageOfPhase(account.kind);
    const personalCaps =
        options.personalCaps ?? personalCapsFromAccount(account);
    const liveTriggerLimits = liveTriggerLimitsFor(
        options.accountPolicy,
        account.plan,
        options.paidPayoutsSinceLastLiveAccount ?? null,
    );
    const context = ruleContextFor(account, stage, personalCaps, {
        instrument: options.instrument ?? null,
        liveTriggerLimits,
        personalDll: options.personalDll ?? null,
        stopPoints: options.stopPoints,
    });
    const sizing = createDocumentedRule(stage, rulebook).size(context);
    return {
        context,
        liveTriggerCoverage:
            stage === SizingStage.Funded ? liveTriggerLimits.coverage : null,
        sizing,
    };
}

export function personalCapsFromAccount(
    account: ReconstructedFundedOrEvalAccount,
    override?: PersonalCaps,
): PersonalCaps {
    if (override) return override;
    const { personalMaxRiskPerTrade } = account;
    return personalMaxRiskPerTrade
        ? {
              ...NO_PERSONAL_CAPS,
              maxRiskPerTrade: dollars(personalMaxRiskPerTrade),
          }
        : NO_PERSONAL_CAPS;
}

export function stageOfPhase(
    phase: TradingPhase.Eval | TradingPhase.Funded,
): SizingStage.Eval | SizingStage.Funded {
    return phase === TradingPhase.Eval ? SizingStage.Eval : SizingStage.Funded;
}

function ruleContextFor(
    account: ReconstructedFundedOrEvalAccount,
    stage: SizingStage.Eval | SizingStage.Funded,
    personalCaps: PersonalCaps,
    options: RuleContextOptions,
): RuleContext {
    const { instrument, liveTriggerLimits, personalDll, stopPoints } = options;
    const placement = instrument === null ? null : { instrument, stopPoints };
    switch (stage) {
        case SizingStage.Eval: {
            return ruleContextAt(
                account.plan,
                SizingStage.Eval,
                account.state,
                {
                    ceiling: null,
                    instrument,
                    personalCaps,
                    personalDll,
                    placeableMinimum: advisorPlaceableMinimum(placement),
                },
            );
        }
        case SizingStage.Funded: {
            return ruleContextAt(
                account.plan,
                SizingStage.Funded,
                account.state,
                {
                    ...liveTriggerRuleCaps(
                        fundedConsistencyCeiling(account),
                        liveTriggerLimits,
                        placement,
                    ),
                    instrument,
                    personalCaps,
                    personalDll,
                },
            );
        }
    }
}
