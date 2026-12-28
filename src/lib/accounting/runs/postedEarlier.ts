export interface EarlierPosting {
    readonly importedAt: Date;
    readonly ledger: string;
}

export interface PostedBooking extends EarlierPosting {
    readonly txnId: string;
}

export function postedEarlier(
    oldestFirst: readonly PostedBooking[],
): Record<string, EarlierPosting> {
    const found = new Map<string, EarlierPosting>();
    for (const { importedAt, ledger, txnId } of oldestFirst)
        if (!found.has(txnId)) found.set(txnId, { importedAt, ledger });
    return Object.fromEntries(found);
}
