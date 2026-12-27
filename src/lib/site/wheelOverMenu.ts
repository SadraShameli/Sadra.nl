const OPEN_MENU =
    '[role="menu"], [role="dialog"], [data-slot="navigation-menu-viewport"]';
const SCROLLABLE: ReadonlySet<string> = new Set(['auto', 'scroll']);

export function holdPageUnderMenu(event: Event): boolean {
    const path = event
        .composedPath()
        .filter((node) => node instanceof HTMLElement);
    const menuIndex = path.findIndex((node) => node.matches(OPEN_MENU));
    if (menuIndex === -1) return false;
    if (
        event instanceof WheelEvent &&
        isTurnedUpOrDown(event) &&
        !path.slice(0, menuIndex + 1).some(canScroll)
    )
        event.preventDefault();
    return true;
}

function canScroll(element: HTMLElement): boolean {
    return (
        element.scrollHeight > element.clientHeight &&
        SCROLLABLE.has(getComputedStyle(element).overflowY)
    );
}

function isTurnedUpOrDown({ ctrlKey, deltaX, deltaY }: WheelEvent): boolean {
    return !ctrlKey && Math.abs(deltaY) > Math.abs(deltaX);
}
