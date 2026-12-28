export const DataTableAlign = {
    Center: 'center',
    End: 'end',
    Start: 'start',
} as const;

export type DataTableAlign =
    (typeof DataTableAlign)[keyof typeof DataTableAlign];
