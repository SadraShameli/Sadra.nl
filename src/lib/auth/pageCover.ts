let focusedBefore: Element | null = null;

export function coverPage(): void {
    if (isPageCovered()) return;
    focusedBefore = document.activeElement;
    document.body.style.visibility = 'hidden';
}

export function isPageCovered(): boolean {
    return document.body.style.visibility === 'hidden';
}

export function returnFocus(): void {
    if (document.activeElement !== document.body) return;
    if (focusedBefore instanceof HTMLElement) {
        focusedBefore.focus({ preventScroll: true });
    }
}

export function uncoverPage(): void {
    if (!isPageCovered()) return;
    document.body.style.removeProperty('visibility');
    returnFocus();
}
