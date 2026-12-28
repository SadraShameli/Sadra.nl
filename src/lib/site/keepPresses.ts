export const MISSING_PART_ID = 'missing-part';
export const PRESSES_READY = 'site:presses-ready';

interface AskingPlan {
    isWaiting: boolean;
    tries: number;
}

export function keepPresses(readyEvent: string, missingPartId: string): void {
    const WAITS_FOR_CODE =
        'button:not([type="submit"]), form[method="post" i]:not([action]) [type="submit"], [role="checkbox"], [role="radio"], [role="switch"]';
    const OPEN_MENU =
        '[aria-haspopup][aria-expanded="true"], [data-slot="navigation-menu-trigger"][aria-expanded="true"]';
    const SITE_FILES = '/_next/';
    const STYLES = `link[rel="stylesheet"][href*="${SITE_FILES}"]`;
    const FIRST_ERROR_STATUS = 400;
    const HARMLESS = 'pointercancel';
    const ASK_AGAIN_MS = 50;
    const LONGEST_WAIT_MS = 20_000;
    const STARTS_WITHIN_MS = 15_000;
    const PAUSES_MS = [1000, 2000, 4000];
    const plans = new Map<string, AskingPlan>();
    const hiddenScripts = new Map<string, HTMLScriptElement[]>();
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
    const askLater = (address: string, ask: () => void): boolean => {
        const plan = plans.get(address) ?? { isWaiting: false, tries: 0 };
        plans.set(address, plan);
        if (plan.isWaiting) return true;
        const pause = PAUSES_MS[plan.tries];
        if (pause === undefined) return false;
        plan.isWaiting = true;
        plan.tries += 1;
        setTimeout(() => {
            plan.isWaiting = false;
            ask();
        }, pause);
        return true;
    };
    const addressOf = (script: HTMLScriptElement): string =>
        script.getAttribute('src') ?? script.src;
    const fetchScript = (address: string): void => {
        const isThere = [...document.querySelectorAll('script')].some(
            (script) => addressOf(script) === address,
        );
        if (isThere) return;
        const script = document.createElement('script');
        script.async = true;
        script.src = address;
        document.head.append(script);
    };
    const willComeLater = (script: HTMLScriptElement): boolean => {
        const address = addressOf(script);
        const hidden = hiddenScripts.get(address) ?? [];
        hiddenScripts.set(address, hidden);
        script.remove();
        if (askLater(address, () => fetchScript(address))) {
            hidden.push(script);
            return true;
        }
        isPartMissing = true;
        if (endsAt === null) showNotice(true);
        for (const lost of hidden.splice(0))
            lost.dispatchEvent(new Event('error'));
        return false;
    };
    const fetchStyleLater = (link: HTMLLinkElement): void => {
        askLater(link.href, () => link.replaceWith(link.cloneNode()));
    };
    const hasRules = ({ sheet }: HTMLLinkElement): boolean => {
        try {
            return sheet !== null && sheet.cssRules.length > 0;
        } catch {
            return false;
        }
    };
    const early = [
        ...document.querySelectorAll<HTMLScriptElement>(
            `script[src*="${SITE_FILES}"]:not([nomodule])`,
        ),
    ];
    const entriesOf = ({ src }: HTMLScriptElement): PerformanceEntry[] =>
        performance.getEntriesByName(src, 'resource');
    const isFailure = (entry: PerformanceEntry): boolean =>
        'responseStatus' in entry &&
        typeof entry.responseStatus === 'number' &&
        (entry.responseStatus === 0 ||
            entry.responseStatus >= FIRST_ERROR_STATUS);
    const hasNothingCome = (script: HTMLScriptElement): boolean =>
        entriesOf(script).every((entry) => isFailure(entry));
    const hasFailed = (script: HTMLScriptElement): boolean =>
        entriesOf(script).length > 0 && hasNothingCome(script);
    const lookBack = (isLost: (script: HTMLScriptElement) => boolean): void => {
        for (const script of early)
            if (script.isConnected && isLost(script)) willComeLater(script);
    };
    const lookBackAtStyles = (): void => {
        for (const link of document.querySelectorAll<HTMLLinkElement>(STYLES))
            if (!hasRules(link)) fetchStyleLater(link);
    };
    const noteNoStart = (): void => {
        if (endsAt !== null) return;
        isPartMissing = true;
        if (kept !== null) showNotice(true);
    };
    const answerLoss = (event: ErrorEvent): void => {
        const { target } = event;
        if (target instanceof HTMLLinkElement && target.matches(STYLES))
            fetchStyleLater(target);
        if (
            !(target instanceof HTMLScriptElement) ||
            !target.src.includes(SITE_FILES)
        )
            return;
        const address = addressOf(target);
        if (
            endsAt !== null &&
            !plans.has(address) &&
            !early.some((known) => addressOf(known) === address)
        ) {
            keeping.abort();
            return;
        }
        if (willComeLater(target)) event.stopImmediatePropagation();
    };

    window.addEventListener('click', answerNotice, { capture: true });
    window.addEventListener('pointerdown', noteUnheard, {
        capture: true,
        signal,
    });
    window.addEventListener('click', keep, { capture: true, signal });
    window.addEventListener('error', answerLoss, { capture: true });
    window.addEventListener(
        'load',
        () => {
            lookBack(hasNothingCome);
            lookBackAtStyles();
            setTimeout(noteNoStart, STARTS_WITHIN_MS);
        },
        { once: true },
    );
    lookBack(hasFailed);
    document.addEventListener(readyEvent, release, { once: true });
}
