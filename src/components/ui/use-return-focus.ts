'use client';

import { useRef } from 'react';

type AutoFocusHandler = (event: Event) => void;

export function isFocusElsewhere({ currentTarget }: Event): boolean {
    const { activeElement, body } = document;
    if (activeElement === null || activeElement === body) return false;
    return !(
        currentTarget instanceof Node && currentTarget.contains(activeElement)
    );
}

export function useReturnFocus({
    onCloseAutoFocus,
    onOpenAutoFocus,
}: {
    readonly onCloseAutoFocus?: AutoFocusHandler | undefined;
    readonly onOpenAutoFocus?: AutoFocusHandler | undefined;
}): { onCloseAutoFocus: AutoFocusHandler; onOpenAutoFocus: AutoFocusHandler } {
    const openerReference = useRef<HTMLElement | null>(null);
    return {
        onCloseAutoFocus: (event) => {
            onCloseAutoFocus?.(event);
            const opener = openerReference.current;
            openerReference.current = null;
            if (event.defaultPrevented) return;
            if (isFocusElsewhere(event)) {
                event.preventDefault();
                return;
            }
            if (!opener?.isConnected) return;
            event.preventDefault();
            opener.focus();
        },
        onOpenAutoFocus: (event) => {
            const active = document.activeElement;
            openerReference.current =
                active instanceof HTMLElement && active !== document.body
                    ? active
                    : null;
            onOpenAutoFocus?.(event);
        },
    };
}
