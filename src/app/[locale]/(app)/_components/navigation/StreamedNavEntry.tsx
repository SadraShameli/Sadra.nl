'use client';

import { type ComponentType, createContext, use } from 'react';

import type { NavEntry } from './siteNavigation';

export const NavEntryView = createContext<ComponentType<{
    readonly entry: NavEntry;
}> | null>(null);

export function StreamedNavEntry({ entry }: { readonly entry: NavEntry }) {
    const View = use(NavEntryView);
    return View === null ? null : <View entry={entry} />;
}
