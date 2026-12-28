const WRITTEN =
    'input, select, textarea, [contenteditable]:not([contenteditable="false"])';

export function isWriting(): boolean {
    return document.activeElement?.matches(WRITTEN) ?? false;
}
