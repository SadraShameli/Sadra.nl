'use client';

import { createContext, type ReactNode, use } from 'react';

import type { NavEntry } from './siteNavigation';

export const NavEntryView = createContext<
    ((entry: NavEntry) => ReactNode) | null
>(null);

export function StreamedNavEntry({ entry }: { readonly entry: NavEntry }) {
    return use(NavEntryView)?.(entry) ?? null;
}
