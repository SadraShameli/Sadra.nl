export const PRESSES_READY = 'site:presses-ready';

export function keepPresses(readyEvent: string): void {
    const WAITS_FOR_CODE =
        'button:not([type="submit"]), form[method="post" i]:not([action]) [type="submit"], [role="checkbox"], [role="radio"], [role="switch"]';
    const OPEN_MENU =
        '[aria-haspopup][aria-expanded="true"], [data-slot="navigation-menu-trigger"][aria-expanded="true"]';
    const SITE_SCRIPTS = '/_next/';
    const HARMLESS = 'pointercancel';
    const ASK_AGAIN_MS = 50;
    const LONGEST_WAIT_MS = 20_000;
    const keeping = new AbortController();
    const { signal } = keeping;
    let kept: Element | null = null;
    let endsAt: null | number = null;
    let nextTry: ReturnType<typeof setTimeout> | undefined;
    let unheard: Element | null = null;

    const isAnswering = (control: Element): boolean => {
        let hasArrived = false;
        const arrive = (): void => {
            hasArrived = true;
        };
        control.addEventListener(HARMLESS, arrive, { capture: true });
        control.dispatchEvent(new PointerEvent(HARMLESS));
        control.removeEventListener(HARMLESS, arrive, { capture: true });
        return hasArrived;
    };
    const isListening = (control: Element): boolean =>
        endsAt !== null && (performance.now() > endsAt || isAnswering(control));

    const noteUnheard = ({ isTrusted, target }: PointerEvent): void => {
        if (!isTrusted || !(target instanceof Element)) return;
        const control = target.closest(WAITS_FOR_CODE);
        unheard = control !== null && !isListening(control) ? control : null;
    };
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
        const wasHeard = control !== unheard;
        unheard = null;
        if (wasHeard && isListening(control)) {
            kept = null;
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        kept = control;
        if (endsAt !== null) release();
    };
    const stayOnPage = (event: Event): void => event.preventDefault();
    const pressAgain = (control: Element): void => {
        if (control.matches(OPEN_MENU)) return;
        control.scrollIntoView({ behavior: 'instant', block: 'nearest' });
        const { height, left, top, width } = control.getBoundingClientRect();
        const press = {
            bubbles: true,
            cancelable: true,
            clientX: left + width / 2,
            clientY: top + height / 2,
        };
        const pointer = { ...press, isPrimary: true, pointerType: 'mouse' };
        control.dispatchEvent(new PointerEvent('pointerdown', pointer));
        control.dispatchEvent(new MouseEvent('mousedown', press));
        control.dispatchEvent(new PointerEvent('pointerup', pointer));
        control.dispatchEvent(new MouseEvent('mouseup', press));
        window.addEventListener('submit', stayOnPage);
        control.dispatchEvent(new MouseEvent('click', { ...press, detail: 1 }));
        window.removeEventListener('submit', stayOnPage);
    };
    const release = (): void => {
        clearTimeout(nextTry);
        endsAt ??= performance.now() + LONGEST_WAIT_MS;
        const control = kept;
        if (control === null) return;
        const isWaiting = control.isConnected && !isAnswering(control);
        if (isWaiting && performance.now() < endsAt) {
            nextTry = setTimeout(release, ASK_AGAIN_MS);
            return;
        }
        kept = null;
        if (control.isConnected && !isWaiting) pressAgain(control);
    };
    const giveUp = ({ target }: Event): void => {
        if (
            target instanceof HTMLScriptElement &&
            target.src.includes(SITE_SCRIPTS)
        )
            keeping.abort();
    };

    window.addEventListener('pointerdown', noteUnheard, {
        capture: true,
        signal,
    });
    window.addEventListener('click', keep, { capture: true, signal });
    window.addEventListener('error', giveUp, { capture: true, signal });
    document.addEventListener(readyEvent, release, { once: true });
}
