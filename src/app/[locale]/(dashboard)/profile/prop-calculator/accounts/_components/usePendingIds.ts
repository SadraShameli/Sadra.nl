'use client';

import { usePendingInputs } from '~/trpc/usePendingInputs';

export function usePendingIds(
    procedure: Parameters<typeof usePendingInputs<{ readonly id: string }>>[0],
): ReadonlySet<string> {
    return new Set(usePendingInputs(procedure).map(({ id }) => id));
}
