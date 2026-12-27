export interface ScrollToTopSnapshot {
    readonly footerTop: () => null | number;
    readonly isOverKeptClear: () => boolean;
    readonly isScrollingUp: boolean;
    readonly scrollY: number;
    readonly viewportHeight: number;
}

export const CLEARANCE_PX = 16;

export const KEPT_CLEAR_SELECTOR =
    'a[href], button, input, select, textarea, [role="button"], [role="link"], [role="tab"], .app-reading';

const SHOW_AFTER_VIEWPORTS = 1;

export function isScrollToTopVisible({
    footerTop,
    isOverKeptClear,
    isScrollingUp,
    scrollY,
    viewportHeight,
}: ScrollToTopSnapshot): boolean {
    if (!isScrollingUp || scrollY <= viewportHeight * SHOW_AFTER_VIEWPORTS)
        return false;
    return (
        (footerTop() ?? viewportHeight) >= viewportHeight && !isOverKeptClear()
    );
}
