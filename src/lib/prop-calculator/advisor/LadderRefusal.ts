import type { EngineText } from '~/lib/prop-calculator/EngineText';

export enum LadderRefusalKind {
    GridTooLarge = 'grid-too-large',
}

export interface LadderGridRefusal {
    readonly kind: LadderRefusalKind.GridTooLarge;
    readonly limit: number;
    readonly size: number;
}

export function ladderRefusalText(
    { format, t }: EngineText,
    refusal: LadderGridRefusal,
): string {
    return t('advisor.engine.ladderRefused', {
        limit: format.count(refusal.limit),
        size: format.count(refusal.size),
    });
}
