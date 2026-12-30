import type {
    RunStatus,
    RunSummary,
    UnreadTransactions,
} from '~/lib/accounting/runs/types';

const MOST_SHOWN = 3;

export interface ImportRecord {
    readonly id: string;
    readonly isNoticeDismissed: boolean;
    readonly apiCredentialIds: readonly string[];
    readonly startDate: string;
    readonly status: RunStatus;
    readonly summary: null | RunSummary;
}

export interface UnreadImport extends UnreadTransactions {
    readonly runId: string;
    readonly startDate: string;
}

interface ReadImport {
    readonly id: string;
    readonly isNoticeDismissed: boolean;
    readonly failed: readonly string[];
    readonly isFinished: boolean;
    readonly read: ReadonlySet<string>;
    readonly startDate: string;
    readonly status: RunStatus;
    readonly summary: RunSummary;
}

export function unreadImports(
    newestFirst: readonly ImportRecord[],
    connectionIds: ReadonlySet<string>,
): UnreadImport[] {
    const imports = newestFirst.flatMap((record) => readImportOf(record));
    const known = (ids: Iterable<string>) =>
        [...ids].filter((id) => connectionIds.has(id));
    const unread: UnreadImport[] = [];
    const seen = new Set<string>();
    for (const [index, record] of imports.entries()) {
        const { failed, read, startDate, status, summary } = record;
        if (status !== 'partial' && status !== 'posted') continue;
        const later = imports
            .slice(0, index)
            .filter((next) => next.isFinished && next.startDate <= startDate);
        const sameSources = later.filter((next) =>
            known(read).every((id) => next.read.has(id)),
        );
        const leftOut = (key: 'skippedNoBank' | 'unknownsCount') =>
            sameSources.some((next) => next.summary[key] === 0)
                ? 0
                : summary[key];
        const unresolved = known(failed).filter((id) =>
            later.every((next) => !next.read.has(id)),
        );
        const skippedNoBank = leftOut('skippedNoBank');
        const unknownNames = leftOut('unknownsCount');
        if (unresolved.length + skippedNoBank + unknownNames === 0) continue;
        const gap = JSON.stringify([
            startDate,
            unresolved.toSorted(),
            skippedNoBank > 0,
            unknownNames > 0,
            skippedNoBank > 0 || unknownNames > 0
                ? [...read, ...failed].toSorted()
                : [],
        ]);
        if (seen.has(gap)) continue;
        seen.add(gap);
        if (!record.isNoticeDismissed)
            unread.push({
                runId: record.id,
                failedSources: unresolved.length,
                skippedNoBank,
                startDate,
                unknownNames,
            });
    }
    return [
        ...unread.filter(({ failedSources }) => failedSources > 0),
        ...unread.filter(({ failedSources }) => failedSources === 0),
    ].slice(0, MOST_SHOWN);
}

function readImportOf({
    apiCredentialIds,
    id,
    isNoticeDismissed,
    startDate,
    status,
    summary,
}: ImportRecord): ReadImport[] {
    if (summary === null) return [];
    const failed = summary.failedSourceIds ?? [];
    const chosen = summary.sourceIds ?? apiCredentialIds;
    return [
        {
            failed,
            id,
            isNoticeDismissed,
            isFinished: status === 'posted' || summary.bookingsCount === 0,
            read: new Set(chosen.filter((id) => !failed.includes(id))),
            startDate,
            status,
            summary,
        },
    ];
}
