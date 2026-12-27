import { cn } from '~/lib/utilities';

export const NAV_MENU_SCROLL_CLASS =
    'max-h-[calc(100svh-7rem)] overflow-x-hidden overflow-y-auto overscroll-contain';

export const NAV_PANEL_CLASS = cn(
    'min-h-55 border-t border-line',
    NAV_MENU_SCROLL_CLASS,
);
