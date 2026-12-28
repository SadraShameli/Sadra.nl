import { useMemo } from 'react';

export function useRowsOfAccount<Row extends { readonly accountId: string }>(
    rows: readonly Row[] | undefined,
    accountId: string,
): readonly Row[] | undefined {
    return useMemo(
        () => rows?.filter((row) => row.accountId === accountId),
        [accountId, rows],
    );
}
