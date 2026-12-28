import type {
    MentalFlag,
    SetupType,
    TradeAssessmentRow,
} from '~/lib/trading/types';

export enum JournalDetail {
    Mental = 'mental',
    Notes = 'notes',
    Window = 'window',
}

export interface JournalEntry extends TradeSummary {
    readonly mentalFlags: MentalFlag[];
    readonly notes: string;
    readonly setupType: null | SetupType;
    readonly unreadable: readonly JournalDetail[];
    readonly windowId: null | string;
    readonly windowLabel: null | string;
}

export interface JournalWindow {
    readonly id: string;
    readonly label: string;
}

export type TradeOutcome = Pick<
    TradeAssessmentRow,
    | 'actualRiskTaken'
    | 'executionDeviations'
    | 'followedPlan'
    | 'outcome'
    | 'outcomeNotes'
    | 'outcomeR'
>;

export type TradeSummary = Pick<
    TradeAssessmentRow,
    'createdAt' | 'grade' | 'id' | 'planId' | 'score'
> &
    TradeOutcome;
