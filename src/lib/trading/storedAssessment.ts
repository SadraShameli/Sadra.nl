import type {
    Answers,
    AssessmentResult,
    TimeWindow,
} from '~/lib/schemas/trading';
import type {
    ExecutionDeviation,
    TradeAssessmentRow,
} from '~/lib/trading/types';

export interface PartialAssessmentDetails {
    readonly answers: { readonly [K in keyof Answers]: Answers[K] | null };
    readonly executionDeviations: ExecutionDeviation[] | null;
    readonly hasUnreadableDetails: true;
    readonly planSnapshot: { readonly windows: TimeWindow[] };
    readonly result: Pick<
        AssessmentResult,
        'redFlags' | 'strengths' | 'weaknesses'
    > & {
        readonly componentScores: Partial<AssessmentResult['componentScores']>;
    };
}

export type AssessmentDetails =
    | Omit<PartialAssessmentDetails, 'executionDeviations'>
    | Pick<TradeAssessmentRow, 'answers' | 'planSnapshot' | 'result'>;

export function hasUnreadableDetails<Details extends object>(
    details: Details,
): details is Extract<
    Details,
    Pick<PartialAssessmentDetails, 'hasUnreadableDetails'>
> {
    return 'hasUnreadableDetails' in details;
}
