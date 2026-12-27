export const PRESSES_READY = 'site:presses-ready';

export function keepPresses(readyEvent: string): void {
    const WAITS_FOR_CODE =
        'button[type="button"], form[method="post" i]:not([action]) [type="submit"], [role="checkbox"], [role="radio"], [role="switch"]';
    const listening = new AbortController();
    const { signal } = listening;
    let kept: Element | null = null;

    const keep = (event: MouseEvent): void => {
        const { target } = event;
        if (
            !event.isTrusted ||
            event.button !== 0 ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            !(target instanceof Element)
        )
            return;
        const control = target.closest(WAITS_FOR_CODE);
        if (control === null) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        kept = control;
    };
    const release = (): void => {
        listening.abort();
        if (kept instanceof HTMLElement && kept.isConnected) kept.click();
    };
    const giveUp = ({ target }: Event): void => {
        if (target instanceof HTMLScriptElement) listening.abort();
    };

    window.addEventListener('click', keep, { capture: true, signal });
    window.addEventListener('error', giveUp, { capture: true, signal });
    document.addEventListener(readyEvent, release, { signal });
}
