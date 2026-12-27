export const PRESSES_READY = 'site:presses-ready';

export function keepPresses(readyEvent: string): void {
    const WAITS_FOR_CODE =
        'button:not([type="submit"]), form[method="post" i]:not([action]) [type="submit"], [role="checkbox"], [role="radio"], [role="switch"]';
    const OPEN_MENU =
        '[aria-haspopup][aria-expanded="true"], [data-slot="navigation-menu-trigger"][aria-expanded="true"]';
    const SITE_SCRIPTS = '/_next/';
    const keeping = new AbortController();
    const { signal } = keeping;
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
    const stayOnPage = (event: Event): void => event.preventDefault();
    const release = (): void => {
        keeping.abort();
        if (!(kept instanceof HTMLElement) || !kept.isConnected) return;
        if (kept.matches(OPEN_MENU)) return;
        kept.scrollIntoView({ behavior: 'instant', block: 'nearest' });
        const { height, left, top, width } = kept.getBoundingClientRect();
        const press = {
            bubbles: true,
            cancelable: true,
            clientX: left + width / 2,
            clientY: top + height / 2,
        };
        const pointer = { ...press, isPrimary: true, pointerType: 'mouse' };
        kept.dispatchEvent(new PointerEvent('pointerdown', pointer));
        kept.dispatchEvent(new MouseEvent('mousedown', press));
        kept.dispatchEvent(new PointerEvent('pointerup', pointer));
        kept.dispatchEvent(new MouseEvent('mouseup', press));
        window.addEventListener('submit', stayOnPage);
        kept.dispatchEvent(new MouseEvent('click', { ...press, detail: 1 }));
        window.removeEventListener('submit', stayOnPage);
    };
    const giveUp = ({ target }: Event): void => {
        if (
            target instanceof HTMLScriptElement &&
            target.src.includes(SITE_SCRIPTS)
        )
            keeping.abort();
    };

    window.addEventListener('click', keep, { capture: true, signal });
    window.addEventListener('error', giveUp, { capture: true, signal });
    document.addEventListener(readyEvent, release, { once: true });
}
