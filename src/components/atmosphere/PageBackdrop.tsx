'use client';

import type { Backdrop } from '~/lib/site/atmosphere/Backdrop';

import { useShowBackdrop } from './backdropStore';

export function PageBackdrop({ backdrop }: { readonly backdrop: Backdrop }) {
    useShowBackdrop(backdrop);
    return null;
}
