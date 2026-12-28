const COMPUTING_INDICATOR =
    '[data-slot="computing-indicator"][aria-busy="true"]';
const SILENCED_VOICE = ['[role="status"]', '[aria-live]']
    .flatMap((voice) => [
        `[aria-busy="true"]${voice}`,
        `[aria-busy="true"] ${voice}`,
    ])
    .join(',');

export function hasComputingIndicator(scope: null | ParentNode): boolean {
    return (scope?.querySelector(COMPUTING_INDICATOR) ?? null) !== null;
}

export function hasSilencedVoice(scope: ParentNode): boolean {
    return scope.querySelector(SILENCED_VOICE) !== null;
}
