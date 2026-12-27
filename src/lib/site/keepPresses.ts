export const MISSING_PART_ID = 'missing-part';
export const PRESSES_READY = 'site:presses-ready';

export function keepPresses(readyEvent: string, missingPartId: string): void {
    const WAITS_FOR_CODE =
        'button:not([type="submit"]), form[method="post" i]:not([action]) [type="submit"], [role="checkbox"], [role="radio"], [role="switch"]';
    const OPEN_MENU =
        '[aria-haspopup][aria-expanded="true"], [data-slot="navigation-menu-trigger"][aria-expanded="true"]';
    const SITE_SCRIPTS = '/_next/';
    const FIRST_ERROR_STATUS = 400;
    const HARMLESS = 'pointercancel';
    const ASK_AGAIN_MS = 50;
    const LONGEST_WAIT_MS = 20_000;
    const fetchedAgain = new Set<string>();
    const keeping = new AbortController();
    const { signal } = keeping;
    let kept: Element | null = null;
    let keptAt = '';
    let endsAt: null | number = null;
    let nextTry: ReturnType<typeof setTimeout> | undefined;
    let isPartMissing = false;
    let unheard: Element | null = null;

    const notice = (): HTMLElement | null =>
        document.querySelector<HTMLElement>(`#${missingPartId}`);
    const showNotice = (isShown: boolean): void => {
        const shown = notice();
        if (shown !== null) shown.hidden = !isShown;
    };
    const loadPageAgain = (): void => {
        if (notice()?.hidden === false) window.location.reload();
    };
    const answerNotice = (event: MouseEvent): void => {
        const { target } = event;
        if (!(target instanceof Element) || !notice()?.contains(target)) {
            showNotice(false);
            return;
        }
        event.stopImmediatePropagation();
        const button = target.closest('button');
        if (button === null) return;
        if (navigator.onLine || button.hasAttribute('aria-busy')) {
            loadPageAgain();
            return;
        }
        button.setAttribute('aria-busy', 'true');
        window.addEventListener('online', loadPageAgain, { once: true });
    };

    const isAnswering = (control: Element): boolean => {
        let hasArrived = false;
        const arrive = (): void => {
            hasArrived = true;
        };
        control.addEventListener(HARMLESS, arrive, { capture: true });
        control.dispatchEvent(new PointerEvent(HARMLESS, { pointerId: -1 }));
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
            if (isPartMissing && !isAnswering(control)) showNotice(true);
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        kept = control;
        keptAt = window.location.pathname;
        if (endsAt !== null) release();
        else if (isPartMissing) showNotice(true);
    };
    const nameOf = (control: Element): string =>
        `${control.getAttribute('aria-label') ?? ''}${control.textContent}`;
    const twinOf = (gone: Element): Element | null => {
        const [twin = null, ...others] = [
            ...document.querySelectorAll(WAITS_FOR_CODE),
        ].filter(
            (control) =>
                nameOf(control) === nameOf(gone) && control.checkVisibility(),
        );
        return nameOf(gone) === '' || others.length > 0 ? null : twin;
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
        if (endsAt === null) {
            showNotice(false);
            endsAt = performance.now() + LONGEST_WAIT_MS;
        }
        if (keptAt !== window.location.pathname) kept = null;
        if (kept?.isConnected === false) kept = twinOf(kept);
        const control = kept;
        if (control === null) return;
        const isWaiting = !isAnswering(control);
        if (isWaiting && performance.now() < endsAt) {
            nextTry = setTimeout(release, ASK_AGAIN_MS);
            return;
        }
        kept = null;
        if (!isWaiting) pressAgain(control);
        else if (isPartMissing) showNotice(true);
    };
    const loseScript = (script: HTMLScriptElement): void => {
        const { src } = script;
        if (fetchedAgain.has(src)) {
            isPartMissing = true;
            if (endsAt === null) showNotice(true);
            return;
        }
        if (endsAt !== null && !early.some((known) => known.src === src)) {
            keeping.abort();
            return;
        }
        fetchedAgain.add(src);
        const again = document.createElement('script');
        again.async = true;
        again.src = script.getAttribute('src') ?? src;
        script.remove();
        document.head.append(again);
    };
    const early = [
        ...document.querySelectorAll<HTMLScriptElement>(
            `script[src*="${SITE_SCRIPTS}"]:not([nomodule])`,
        ),
    ];
    const entriesOf = ({ src }: HTMLScriptElement): PerformanceEntry[] =>
        performance.getEntriesByName(src, 'resource');
    const hasFailed = (script: HTMLScriptElement): boolean =>
        entriesOf(script).some(
            (entry) =>
                'responseStatus' in entry &&
                typeof entry.responseStatus === 'number' &&
                (entry.responseStatus === 0 ||
                    entry.responseStatus >= FIRST_ERROR_STATUS),
        );
    const hasNeverCome = (script: HTMLScriptElement): boolean =>
        entriesOf(script).length === 0;
    const lookBack = (isLost: (script: HTMLScriptElement) => boolean): void => {
        for (const script of early)
            if (script.isConnected && isLost(script)) loseScript(script);
    };

    window.addEventListener('click', answerNotice, { capture: true });
    window.addEventListener('pointerdown', noteUnheard, {
        capture: true,
        signal,
    });
    window.addEventListener('click', keep, { capture: true, signal });
    window.addEventListener(
        'error',
        ({ target }) => {
            if (
                target instanceof HTMLScriptElement &&
                target.src.includes(SITE_SCRIPTS)
            )
                loseScript(target);
        },
        { capture: true },
    );
    window.addEventListener('load', () => lookBack(hasNeverCome), {
        once: true,
    });
    lookBack(hasFailed);
    document.addEventListener(readyEvent, release, { once: true });
}
