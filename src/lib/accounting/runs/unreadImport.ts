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
    const unread = imports.flatMap((record, index) => {
        const { failed, read, startDate, status, summary } = record;
        if (status !== 'partial' && status !== 'posted') return [];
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
        const failedSources = known(failed).filter((id) =>
            later.every((next) => !next.read.has(id)),
        ).length;
        const skippedNoBank = leftOut('skippedNoBank');
        const unknownNames = leftOut('unknownsCount');
        return failedSources + skippedNoBank + unknownNames === 0
            ? []
            : {
                  runId: record.id,
                  failedSources,
                  skippedNoBank,
                  startDate,
                  unknownNames,
              };
    });
    const dismissed = new Set(
        imports
            .filter((record) => record.isNoticeDismissed)
            .map((record) => record.id),
    );
    const shown = unread.filter(
        (item, index) =>
            !dismissed.has(item.runId) &&
            unread.slice(0, index).every((newer) => !isSameGap(newer, item)),
    );
    return [
        ...shown.filter(({ failedSources }) => failedSources > 0),
        ...shown.filter(({ failedSources }) => failedSources === 0),
    ].slice(0, MOST_SHOWN);
}

function isSameGap(a: UnreadImport, b: UnreadImport): boolean {
    return (
        a.startDate === b.startDate &&
        a.failedSources === b.failedSources &&
        a.skippedNoBank > 0 === b.skippedNoBank > 0 &&
        a.unknownNames > 0 === b.unknownNames > 0
    );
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
