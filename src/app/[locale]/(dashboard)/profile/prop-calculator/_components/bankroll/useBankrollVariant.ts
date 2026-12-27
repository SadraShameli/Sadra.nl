'use client';

import { useMemo } from 'react';

import type { BankrollPlanVariantInputs } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_workers/toolsWorkerMessages';
import type { RulebookParameters } from '~/lib/prop-calculator/advisor';

import { useCalculatorInputs } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/CalculatorProvider';
import { useToolRulebook } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/useToolRulebook';

import type { RulebookSource } from './rulebookSource';

import { bankrollVariantFor } from './bankrollModel';

export interface BankrollVariant {
    readonly rulebook: RulebookParameters;
    readonly rulebookSource: RulebookSource;
    readonly variant: BankrollPlanVariantInputs;
}

export function useBankrollVariant(): BankrollVariant {
    const { state: calculatorState } = useCalculatorInputs();
    const { rulebook, source: rulebookSource } = useToolRulebook();
    const variant = useMemo(
        () => bankrollVariantFor(calculatorState, rulebook),
        [calculatorState, rulebook],
    );
    return { rulebook, rulebookSource, variant };
}
