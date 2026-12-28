'use client';

import { useState } from 'react';

import { useOnLeave } from '~/components/useOnLeave';

interface WindowState {
    readonly defaultOpen?: boolean | undefined;
    readonly onOpenChange?: ((isOpen: boolean) => void) | undefined;
    readonly open?: boolean | undefined;
}

export function useClosedOnLeave({
    defaultOpen = false,
    onOpenChange,
    open,
}: WindowState): {
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly open: boolean;
} {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    useOnLeave(() => setIsOpen(false));
    return {
        onOpenChange: (next) => {
            setIsOpen(next);
            onOpenChange?.(next);
        },
        open: open ?? isOpen,
    };
}
