import { scoreAssessment } from './scoring';
import {
    type AssessmentDetails,
    hasUnreadableDetails,
} from './storedAssessment';
import type { AssessmentResult, ComponentScore, WeightCategory } from './types';

export function explainedResult(
    details: AssessmentDetails,
): AssessmentDetails['result'] {
    if (hasUnreadableDetails(details)) return details.result;
    const { result } = details;
    const explained = scoreAssessment(details.planSnapshot, details.answers);
    if (isRuledOut(explained) !== isRuledOut(result)) return result;
    const noted = (category: WeightCategory): ComponentScore => ({
        ...result.componentScores[category],
        note: explained.componentScores[category].note,
    });
    return {
        ...result,
        componentScores: {
            bias: noted('bias'),
            context: noted('context'),
            dol: noted('dol'),
            entry: noted('entry'),
            mental: noted('mental'),
            rr: noted('rr'),
            sl: noted('sl'),
            state: noted('state'),
        },
        improvements: explained.improvements,
        redFlags: explained.redFlags,
        strengths: explained.strengths,
        weaknesses: explained.weaknesses,
    };
}

function isRuledOut({ redFlags }: AssessmentResult): boolean {
    return redFlags.length > 0;
}
