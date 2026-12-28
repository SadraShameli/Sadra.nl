import type { FocusEvent } from 'react';

export function showFocused({
    currentTarget,
    relatedTarget,
    target,
}: FocusEvent<HTMLElement>): void {
    const isMoveWithin =
        relatedTarget !== null && currentTarget.contains(target);
    if (isMoveWithin && target.matches(':focus-visible'))
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
