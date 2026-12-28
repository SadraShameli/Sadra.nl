'use client';

import { type AriaAttributes, createContext, type ReactNode } from 'react';

type ChartName = Pick<AriaAttributes, 'aria-label' | 'aria-labelledby'>;

export const ChartNameContext = createContext<ChartName>({});

export function ChartsNamed({
    children,
    ...name
}: ChartName & { readonly children: ReactNode }) {
    return <ChartNameContext value={name}>{children}</ChartNameContext>;
}
