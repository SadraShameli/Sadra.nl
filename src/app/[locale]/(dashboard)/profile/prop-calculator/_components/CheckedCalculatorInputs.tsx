'use client';

import { useTranslations } from 'next-intl';

import { InfoNote } from '~/components/InfoNote';

import { CalculatorInputsForm } from './CalculatorInputsForm';
import type { EvalLadderScope } from './AppliedEvalLadderNotice';
import { InvalidInputsProvider, useHasInvalidInput } from './invalidInputs';

export function CheckedCalculatorInputs({
    evalLadderScope,
}: {
    readonly evalLadderScope: EvalLadderScope;
}) {
    return (
        <InvalidInputsProvider>
            <CalculatorInputsForm evalLadderScope={evalLadderScope} />
            <InvalidInputNote />
        </InvalidInputsProvider>
    );
}

function InvalidInputNote() {
    const t = useTranslations('propTools.inputsSummary');
    return useHasInvalidInput() ? <InfoNote>{t('invalid')}</InfoNote> : null;
}
