'use client';

import {
    useIsMutating,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { addDays } from 'date-fns';
import { AlertCircle, ChevronDown, Download, StopCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { useId, useMemo, useState } from 'react';

import { ChartSkeleton } from '~/components/ChartSkeleton';
import { latePart } from '~/components/latePart';
import { LoadNotice } from '~/components/LoadedContent';
import { LoadingStatus } from '~/components/LoadingStatus';
import { BlockableLink, useHoldUnsaved } from '~/components/NavigationBlocker';
import { PanelErrorBoundary } from '~/components/PanelErrorBoundary';
import { StatusRow, StatusTone } from '~/components/StatusRow';
import { TabsStrip } from '~/components/TabsStrip';
import { ToolPanel } from '~/components/ToolPanel';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { EmptyState } from '~/components/ui/empty-state';
import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { FIELD_SURFACE_CLASS } from '~/components/ui/field-surface';
import { FilePicker } from '~/components/ui/file-picker';
import { IsoDatePicker } from '~/components/ui/iso-date-picker';
import { SkeletonText } from '~/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { useOnDiscard } from '~/components/useOnDiscard';
import { useToday } from '~/components/useToday';
import type { RunId } from '~/lib/accounting/core/ids';
import type {
    ConversionResult,
    LedgerReference,
} from '~/lib/accounting/core/types';
import {
    CredentialRegistry,
    CredentialRole,
} from '~/lib/accounting/credentials/index';
import type { ImportEvent, Stage } from '~/lib/accounting/runner-types';
import { STAGES } from '~/lib/accounting/runner-types';
import type { UnreadImport } from '~/lib/accounting/runs/unreadImport';
import { errorText } from '~/lib/i18n/ErrorText';
import { sentenceOf } from '~/lib/i18n/sentenceOf';
import { useErrorText, useText } from '~/lib/i18n/useText';
import { DurationFormat } from '~/lib/lifting/format';
import { localIsoDate, parseLocalDate } from '~/lib/localDate';
import { apiRoutes, routes } from '~/lib/site/routes';
import { cn } from '~/lib/utilities';
import { useTRPC } from '~/trpc/react';

import { BookingsTable } from './BookingsTable';
import { CounterpartNameSelect } from './CounterpartNameSelect';
import { EventLog, type LogLine } from './EventLog';
import { NoConnectionPanel } from './NoConnectionPanel';
import { RecentImports } from './RecentImports';
import {
    MatchAuditTable,
    PerCounterpartTable,
    UnknownsTable,
} from './ResultTables';
import { RunFigures } from './RunFigures';
import {
    PostingQuestion,
    PostingReport,
    PostRunButton,
    RunFailureAlert,
} from './RunPosting';
import { type StageState, StageStepper } from './StageStepper';
import { useActiveCredentials } from './useActiveCredentials';
import { useBookingEdits } from './useBookingEdits';
import { useImportStream } from './useImportStream';
import { useNewestEntry } from './useNewestEntry';
import { useRunPosting } from './useRunPosting';
import { useSentToast } from './useSentToast';

const ResultsCharts = dynamic(
    latePart(async () => {
        const charts = await import('./ResultsCharts');
        return charts.ResultsCharts;
    }),
    {
        loading: PendingResultsCharts,
    },
);

const isFileSourceKind = (kind: string): boolean =>
    CredentialRegistry.instance.get(kind)?.transactionSourceKind === 'file';

enum ResultView {
    Audit = 'audit',
    Bookings = 'bookings',
    PerCounterpart = 'per-counterpart',
    Unknowns = 'unknowns',
}

enum SourceProblem {
    File = 'file',
    Payer = 'payer',
}

const RESULT_VIEWS = Object.values(ResultView);

interface LoadedFile {
    content: string;
    name: string;
}

const requiresPayer = (kind: string): boolean =>
    CredentialRegistry.instance.get(kind)?.requiresPayer === true;

async function loadFileContent(
    file: File,
    credentialId: string,
    setFileContents: (
        updater: (previous: Map<string, LoadedFile>) => Map<string, LoadedFile>,
    ) => void,
): Promise<void> {
    const content = await file.text();
    setFileContents((previous) =>
        new Map(previous).set(credentialId, { content, name: file.name }),
    );
}

const IDLE_STAGE_STATE = { status: 'idle' as const };

const startOfYear = (day: Date) => `${String(day.getFullYear())}-01-01`;

const dayAfter = (iso: string): string | undefined => {
    const date = parseLocalDate(iso);
    return date && localIsoDate(addDays(date, 1));
};

export function AccountingDashboard() {
    const t = useTranslations('accounting.runs.plan');
    const loads = useTranslations('accounting.labels.loads');
    const progressText = useTranslations('accounting.runs.progress');
    const label = useTranslations('accounting.labels');
    const { format, t: stageName } = useText('accounting.runs.log');
    const translateError = useErrorText();
    const {
        accounting,
        connections,
        isError: isConnectionsFailed,
        isLoading,
        source,
        sources,
    } = useActiveCredentials();
    const accountingCredentialId = accounting?.id ?? '';
    const api = useTRPC();
    const queryClient = useQueryClient();
    const savingRules = useIsMutating({
        mutationKey: api.accounting.rules.pathKey(),
    });
    const savingBankAccounts = useIsMutating({
        mutationKey: api.accounting.bankAccounts.pathKey(),
    });
    const savingConnection = useIsMutating({
        mutationKey: api.accounting.credentials.setActive.mutationKey(),
    });
    const isSavingSettings =
        savingRules + savingBankAccounts + savingConnection > 0;
    const startDateId = useId();
    const sourcesId = useId();

    const todayDate = useToday();
    const today = todayDate && localIsoDate(todayDate);
    const [isChecked, setIsChecked] = useState(false);

    const {
        isResolving: isStartDateResolving,
        latestDateQuery,
        setStartDate,
        startDate,
        unreadImportQuery,
    } = useRunStartDate(accountingCredentialId, isLoading);
    const [importCount, setImportCount] = useState(0);
    const [importedFrom, setImportedFrom] = useState<string>();

    const stream = useImportStream<ImportEvent>();
    const result =
        stream.events.findLast((event) => event.kind === 'preview')?.result ??
        null;
    const runId =
        stream.events.findLast((event) => event.kind === 'run')?.runId ?? null;

    const [chosenSourceIds, setChosenSourceIds] = useState<null | string[]>(
        null,
    );
    const apiCredentialIds = chosenSourceIds ?? (source ? [source.id] : []);
    const [fileContents, setFileContents] = useState<Map<string, LoadedFile>>(
        new Map(),
    );
    const [payers, setPayers] = useState<Map<string, string>>(new Map());
    useHoldUnsaved(fileContents.size > 0 && result === null);
    useOnDiscard(() => {
        setChosenSourceIds(null);
        setFileContents(new Map());
        setPayers(new Map());
        setIsChecked(false);
    });
    const changePayer = (id: string, payer: string | undefined) => {
        setPayers((previous) => {
            const next = new Map(previous);
            if (payer === undefined) next.delete(id);
            else next.set(id, payer);
            return next;
        });
    };
    const toggleSource = (id: string, isChecked: boolean) => {
        setChosenSourceIds(
            isChecked
                ? [...apiCredentialIds, id]
                : apiCredentialIds.filter((x) => x !== id),
        );
        if (isChecked) {
            return;
        }

        setPayers((previous) => {
            if (!previous.has(id)) return previous;
            const next = new Map(previous);
            next.delete(id);
            return next;
        });
        setFileContents((previous) => {
            if (!previous.has(id)) return previous;
            const next = new Map(previous);
            next.delete(id);
            return next;
        });
    };

    const stageState = useMemo<Record<Stage, StageState>>(() => {
        const init = Object.fromEntries(
            STAGES.map((id) => [id, IDLE_STAGE_STATE]),
        ) as Record<Stage, StageState>;
        for (const event of stream.events) {
            if (event.kind !== 'stage') {
                continue;
            }

            const isStopped = !stream.running && event.status === 'started';
            init[event.stage] = {
                durationMs: event.durationMs,
                status: isStopped ? 'idle' : event.status,
            };
        }
        return init;
    }, [stream.events, stream.running]);

    const logLines = useMemo<LogLine[]>(() => {
        const out: LogLine[] = [];
        let ts = stream.lastEventAt;
        for (const event of stream.events) {
            ts += 1;
            if (event.kind === 'log') {
                out.push({
                    level: event.level,
                    message: translateError(event.message),
                    ts,
                });
            } else if (event.kind === 'stage') {
                const stage = stageName(`stages.${event.stage}`);
                const message = translateError(event.message ?? '');
                out.push({
                    level: 'info',
                    message:
                        event.status === 'started'
                            ? `▶ ${stage} ${message}`
                            : `✓ ${stage}${message ? `: ${message}` : ''}${
                                  event.durationMs
                                      ? ` (${DurationFormat.ms(format, event.durationMs)})`
                                      : ''
                              }`,
                    ts,
                });
            }
        }
        return out;
    }, [format, stageName, stream.events, stream.lastEventAt, translateError]);

    const fileSourceIds = useMemo(
        () =>
            new Set(
                sources
                    .filter((s) => isFileSourceKind(s.kind))
                    .map((s) => s.id),
            ),
        [sources],
    );
    const payerSourceIds = useMemo(
        () =>
            new Set(
                sources.filter((s) => requiresPayer(s.kind)).map((s) => s.id),
            ),
        [sources],
    );
    if (!isLoading && !isConnectionsFailed && sources.length === 0)
        return <NoConnectionPanel role={CredentialRole.Transactions} />;

    const sourceProblems = new Map(
        apiCredentialIds.flatMap((id): [string, SourceProblem][] => {
            if (!fileSourceIds.has(id)) return [];
            if (!fileContents.has(id)) return [[id, SourceProblem.File]];
            return payerSourceIds.has(id) && !payers.has(id)
                ? [[id, SourceProblem.Payer]]
                : [];
        }),
    );
    const isStartDateUnreadable =
        startDate === undefined || parseLocalDate(startDate) === undefined;
    const isStartDateWrong =
        isStartDateUnreadable || (today !== undefined && startDate > today);
    const isReady =
        !isStartDateWrong &&
        apiCredentialIds.length > 0 &&
        sourceProblems.size === 0;

    const handleRun = async () => {
        setIsChecked(!isReady);
        if (!isReady) return;
        setImportedFrom(startDate);
        setImportCount((count) => count + 1);
        const selectedApiIds = apiCredentialIds.filter(
            (id) => !fileSourceIds.has(id),
        );
        const files = apiCredentialIds
            .filter((id) => fileSourceIds.has(id))
            .map((id) => ({
                content: fileContents.get(id)?.content ?? '',
                credentialId: id,
                payer: payers.get(id),
            }));
        await stream.start({
            body: JSON.stringify({
                accountingCredentialId: accountingCredentialId || undefined,
                apiCredentialIds: selectedApiIds,
                files,
                startDate,
            }),
            headers: { 'Content-Type': 'application/json' },
            method: 'POST',
            url: apiRoutes.accounting.run,
        });
        await Promise.all([
            queryClient.invalidateQueries(
                api.accounting.runs.list.pathFilter(),
            ),
            queryClient.invalidateQueries(
                api.accounting.runs.unread.pathFilter(),
            ),
        ]);
    };
    const selectedSources = sources.filter(({ id }) =>
        apiCredentialIds.includes(id),
    );
    const sourceLabel =
        selectedSources.length === 0
            ? t('chooseSources')
            : selectedSources.length === 1
              ? selectedSources[0]?.label
              : selectedSources.length === sources.length
                ? t('allSources')
                : t('selectedSources', {
                      count: String(selectedSources.length),
                  });
    const hasStarted = stream.running || stream.events.length > 0;

    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardContent className="flex flex-col gap-5">
                    <div className="grid w-full max-w-2xl grid-cols-1 items-start gap-5 md:grid-cols-2">
                        <Field data-invalid={isChecked && isStartDateWrong}>
                            <FieldLabel htmlFor={startDateId}>
                                {t('startDate')}
                            </FieldLabel>
                            {isStartDateResolving ? (
                                <>
                                    <LoadingStatus>
                                        {t('resolvingStart')}
                                    </LoadingStatus>
                                    <div
                                        aria-busy="true"
                                        className={cn(
                                            FIELD_SURFACE_CLASS,
                                            'flex h-(--control-height) items-center px-3',
                                        )}
                                    >
                                        <SkeletonText />
                                    </div>
                                </>
                            ) : (
                                <IsoDatePicker
                                    aria-invalid={isChecked && isStartDateWrong}
                                    id={startDateId}
                                    max={today}
                                    onChange={setStartDate}
                                    value={startDate}
                                />
                            )}
                            {isChecked && isStartDateWrong && (
                                <FieldError>
                                    {isStartDateUnreadable
                                        ? errorText('validation.enterDate')
                                        : t('startDateInFuture')}
                                </FieldError>
                            )}
                        </Field>

                        <Field
                            className="min-w-0"
                            data-invalid={
                                isChecked && apiCredentialIds.length === 0
                            }
                        >
                            <FieldLabel htmlFor={sourcesId}>
                                {t('sources')}
                            </FieldLabel>
                            <LoadNotice
                                noun={loads('connections')}
                                query={connections}
                            />
                            {isLoading ? (
                                <SkeletonText className="w-36" />
                            ) : (
                                sources.length > 0 && (
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                id={sourcesId}
                                                className={cn(
                                                    FIELD_SURFACE_CLASS,
                                                    'w-full justify-between px-3 font-normal',
                                                )}
                                                aria-label={t('sources')}
                                                aria-describedby={
                                                    sourcesId + '-value'
                                                }
                                                aria-invalid={
                                                    isChecked &&
                                                    apiCredentialIds.length ===
                                                        0
                                                }
                                            >
                                                <span
                                                    id={sourcesId + '-value'}
                                                    className="truncate"
                                                >
                                                    {sourceLabel}
                                                </span>
                                                <ChevronDown aria-hidden />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent
                                            align="start"
                                            className="w-(--radix-dropdown-menu-trigger-width)"
                                        >
                                            {sources.map((s) => (
                                                <DropdownMenuCheckboxItem
                                                    key={s.id}
                                                    checked={apiCredentialIds.includes(
                                                        s.id,
                                                    )}
                                                    onSelect={(event) =>
                                                        event.preventDefault()
                                                    }
                                                    onCheckedChange={(
                                                        checked,
                                                    ) =>
                                                        toggleSource(
                                                            s.id,
                                                            checked,
                                                        )
                                                    }
                                                >
                                                    {s.label}
                                                </DropdownMenuCheckboxItem>
                                            ))}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                )
                            )}
                            {isChecked && apiCredentialIds.length === 0 && (
                                <FieldError>{t('noSource')}</FieldError>
                            )}
                        </Field>
                        <ul className="col-span-full m-0 grid list-none grid-cols-subgrid items-start gap-y-5 p-0 empty:hidden">
                            {selectedSources
                                .filter(
                                    (s) =>
                                        fileSourceIds.has(s.id) ||
                                        payerSourceIds.has(s.id),
                                )
                                .map((s) => (
                                    <SourceOption
                                        file={fileContents.get(s.id)}
                                        isFile={fileSourceIds.has(s.id)}
                                        isPayerNeeded={payerSourceIds.has(s.id)}
                                        key={s.id}
                                        onFile={(file) => {
                                            void loadFileContent(
                                                file,
                                                s.id,
                                                setFileContents,
                                            );
                                        }}
                                        onPayerChange={(payer) =>
                                            changePayer(s.id, payer)
                                        }
                                        payer={payers.get(s.id)}
                                        problem={
                                            isChecked
                                                ? sourceProblems.get(s.id)
                                                : undefined
                                        }
                                        source={s}
                                    />
                                ))}
                        </ul>
                    </div>
                    <LoadNotice
                        noun={loads('latestBooking')}
                        query={latestDateQuery}
                    />
                    <LoadNotice
                        noun={loads('earlierImports')}
                        query={unreadImportQuery}
                    />
                    {unreadImportQuery.data?.map((unread) => (
                        <UnreadImportNotice
                            key={unread.runId}
                            onStart={setStartDate}
                            unread={unread}
                        />
                    ))}
                    <div className="flex justify-end gap-2">
                        {stream.running ? (
                            <Button onClick={stream.abort} variant="outline">
                                <StopCircle /> {t('abort')}
                            </Button>
                        ) : null}
                        <Button
                            disabled={
                                stream.running ||
                                isStartDateResolving ||
                                isSavingSettings
                            }
                            onClick={handleRun}
                        >
                            <Download /> {t('run')}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {hasStarted && (
                <PanelErrorBoundary section={progressText('title')}>
                    <RunProgress
                        isRunning={stream.running}
                        key={importCount}
                        lines={logLines}
                        state={stageState}
                    />
                </PanelErrorBoundary>
            )}

            {stream.error && (
                <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{stream.error}</AlertDescription>
                </Alert>
            )}

            {result && (
                <ResultsView
                    accountingCredentialId={accountingCredentialId}
                    result={result}
                    runId={runId}
                    startDate={importedFrom}
                    targetLabel={
                        accounting?.label ?? label('accountingBackend')
                    }
                />
            )}

            {!hasStarted && <RecentImports />}
        </div>
    );
}

function PendingResultsCharts() {
    const t = useTranslations('accounting.bookings.charts');
    return (
        <div aria-busy="true" className="grid gap-6 lg:grid-cols-2">
            <ToolPanel
                description={t('perDayDescription')}
                title={t('perDayTitle')}
            >
                <ChartSkeleton />
            </ToolPanel>
            <ToolPanel description={t('topDescription')} title={t('topTitle')}>
                <SkeletonText className="w-full" />
            </ToolPanel>
        </div>
    );
}

function ResultsView({
    accountingCredentialId,
    result,
    runId,
    startDate,
    targetLabel,
}: {
    accountingCredentialId: string;
    result: ConversionResult;
    runId: null | RunId;
    startDate: string | undefined;
    targetLabel: string;
}) {
    const t = useTranslations('accounting.runs.results');
    const loads = useTranslations('accounting.labels.loads');
    const api = useTRPC();
    const isPostable = accountingCredentialId.length > 0;

    const runQ = useQuery(
        api.accounting.runs.get.queryOptions(
            { id: runId ?? '' },
            { enabled: runId !== null },
        ),
    );
    const { bookings, editBooking, isSaving } = useBookingEdits(
        runQ.data?.bookings ?? result.bookings,
        runId,
    );
    const newestEntry = useNewestEntry(accountingCredentialId, startDate);
    const shown = useMemo(() => ({ ...result, bookings }), [bookings, result]);
    const [view, setView] = useState(ResultView.Bookings);

    const ledgersQ = useQuery(
        api.accounting.ledgers.list.queryOptions(
            { credentialId: accountingCredentialId },
            { enabled: isPostable },
        ),
    );
    const rulesQ = useQuery(
        api.accounting.rules.list.queryOptions(
            { credentialId: accountingCredentialId },
            { enabled: isPostable },
        ),
    );
    const ledgerOptions = useMemo<LedgerReference[]>(
        () =>
            (ledgersQ.data ?? []).map((l) => ({
                id: l.externalId,
                label: `${l.code} ${l.description}`,
            })),
        [ledgersQ.data],
    );

    const posting = useRunPosting({
        accountingCredentialId,
        bookings,
        isSavingEdits: isSaving,
        onCompleted: useSentToast(),
        runId,
    });
    const hasBookingsLeft = posting.counts.posted < bookings.length;

    return (
        <div className="flex flex-col gap-6">
            <PanelErrorBoundary section={t('totals')}>
                <RunFigures
                    bookings={bookings}
                    findings={{
                        skipped: result.skippedCurrency + result.skippedNoBank,
                        unknownNames: result.unknowns.length,
                        unknownTransactions: result.unknowns.reduce(
                            (sum, { count }) => sum + count,
                            0,
                        ),
                    }}
                />
            </PanelErrorBoundary>
            <PanelErrorBoundary section={t('title')}>
                <ToolPanel
                    actions={
                        isPostable && hasBookingsLeft ? (
                            <PostRunButton
                                bookingCount={bookings.length}
                                newestEntry={newestEntry}
                                posting={posting}
                                question={PostingQuestion.Post}
                                targetLabel={targetLabel}
                            />
                        ) : undefined
                    }
                    description={t('description')}
                    title={t('title')}
                >
                    {!isPostable && (
                        <StatusRow
                            actions={
                                <Button asChild size="sm" variant="outline">
                                    <BlockableLink
                                        href={routes.accounting.connections}
                                    >
                                        {t('openConnections')}
                                    </BlockableLink>
                                </Button>
                            }
                            title={t('connectionNeeded')}
                            tone={StatusTone.Warn}
                        />
                    )}
                    <LoadNotice noun={loads('rules')} query={rulesQ} />
                    <PostingReport posting={posting} />
                    {posting.isReadAgain && runQ.data && (
                        <RunFailureAlert run={runQ.data} />
                    )}
                    {result.unknowns.length > 0 && (
                        <StatusRow
                            actions={
                                view === ResultView.Unknowns ? undefined : (
                                    <Button
                                        onClick={() =>
                                            setView(ResultView.Unknowns)
                                        }
                                        size="sm"
                                        type="button"
                                        variant="outline"
                                    >
                                        {t('showUnknowns')}
                                    </Button>
                                )
                            }
                            detail={t('unknownsDetail')}
                            title={t('unknownsTitle', {
                                count: result.unknowns.length,
                            })}
                            tone={StatusTone.Warn}
                        />
                    )}
                    {bookings.length === 0 && result.unknowns.length === 0 ? (
                        <EmptyState
                            description={t('emptyDescription')}
                            title={t('emptyTitle')}
                        />
                    ) : (
                        <Tabs
                            className="gap-4"
                            onValueChange={(next) =>
                                setView(
                                    RESULT_VIEWS.find(
                                        (v: string) => v === next,
                                    ) ?? ResultView.Bookings,
                                )
                            }
                            value={view}
                        >
                            <TabsStrip activeKey={view}>
                                <TabsList className="w-max">
                                    <TabsTrigger value={ResultView.Bookings}>
                                        {t('bookings', {
                                            count: String(bookings.length),
                                        })}
                                    </TabsTrigger>
                                    <TabsTrigger
                                        value={ResultView.PerCounterpart}
                                    >
                                        {t('perCounterpart')}
                                    </TabsTrigger>
                                    <TabsTrigger value={ResultView.Audit}>
                                        {t('audit', {
                                            count: String(
                                                result.matches.length,
                                            ),
                                        })}
                                    </TabsTrigger>
                                    <TabsTrigger value={ResultView.Unknowns}>
                                        {t('unknowns', {
                                            count: String(
                                                result.unknowns.length,
                                            ),
                                        })}
                                    </TabsTrigger>
                                </TabsList>
                            </TabsStrip>
                            <TabsContent value={ResultView.Bookings}>
                                {bookings.length === 0 ? (
                                    <EmptyState title={t('noBookings')} />
                                ) : (
                                    <BookingsTable
                                        bookingLocks={runQ.data?.bookingLocks}
                                        bookings={bookings}
                                        credentialId={accountingCredentialId}
                                        ledgerOptions={ledgerOptions}
                                        onEdit={editBooking}
                                        postedEarlier={runQ.data?.postedEarlier}
                                        postings={posting.byTxnId}
                                        rules={rulesQ.data ?? []}
                                    />
                                )}
                            </TabsContent>
                            <TabsContent value={ResultView.PerCounterpart}>
                                <PerCounterpartTable result={shown} />
                            </TabsContent>
                            <TabsContent value={ResultView.Audit}>
                                <MatchAuditTable result={result} />
                            </TabsContent>
                            <TabsContent value={ResultView.Unknowns}>
                                <UnknownsTable
                                    credentialId={
                                        isPostable
                                            ? accountingCredentialId
                                            : undefined
                                    }
                                    ledgerOptions={
                                        isPostable ? ledgerOptions : undefined
                                    }
                                    result={result}
                                />
                            </TabsContent>
                        </Tabs>
                    )}
                </ToolPanel>
            </PanelErrorBoundary>
            {result.bookings.length > 0 && (
                <PanelErrorBoundary section={t('charts')}>
                    <ResultsCharts result={shown} />
                </PanelErrorBoundary>
            )}
        </div>
    );
}

function RunProgress({
    isRunning,
    lines,
    state,
}: {
    readonly isRunning: boolean;
    readonly lines: LogLine[];
    readonly state: Record<Stage, StageState>;
}) {
    const t = useTranslations('accounting.runs.progress');
    const [choice, setChoice] = useState<boolean | null>(null);
    const errors = lines.filter(({ level }) => level === 'error');
    const warnings = lines.filter(({ level }) => level === 'warn');
    return (
        <Collapsible
            asChild
            className="group/log"
            onOpenChange={setChoice}
            open={choice ?? isRunning}
        >
            <ToolPanel
                actions={
                    <CollapsibleTrigger asChild>
                        <Button size="sm" type="button" variant="outline">
                            {t('log')}
                            <ChevronDown
                                aria-hidden
                                className="size-3.5 transition-transform group-data-[state=open]/log:rotate-180 motion-reduce:transition-none"
                            />
                        </Button>
                    </CollapsibleTrigger>
                }
                title={t('title')}
            >
                <StageStepper
                    stages={STAGES.map((id) => ({
                        id,
                        label: t(`stages.${id}`),
                    }))}
                    state={state}
                />
                {errors.map(({ message }, index) => (
                    <StatusRow
                        key={index}
                        title={message}
                        tone={StatusTone.Fail}
                    />
                ))}
                {warnings.length > 0 && <EventLog lines={warnings} />}
                <CollapsibleContent>
                    <EventLog lines={lines} />
                </CollapsibleContent>
            </ToolPanel>
        </Collapsible>
    );
}

function SourceOption({
    file,
    isFile,
    isPayerNeeded,
    onFile,
    onPayerChange,
    payer,
    problem,
    source,
}: {
    readonly file: LoadedFile | undefined;
    readonly isFile: boolean;
    readonly isPayerNeeded: boolean;
    readonly onFile: (file: File) => void;
    readonly onPayerChange: (payer: string | undefined) => void;
    readonly payer: string | undefined;
    readonly problem: SourceProblem | undefined;
    readonly source: { readonly id: string; readonly label: string };
}) {
    const t = useTranslations('accounting.runs.plan');
    return (
        <li className="flex min-w-0 flex-col gap-4">
            <Field>
                <FieldLabel
                    htmlFor={isFile ? `source-file-${source.id}` : undefined}
                >
                    {source.label}
                </FieldLabel>
                {isFile && (
                    <FilePicker
                        accept=".csv"
                        aria-invalid={problem === SourceProblem.File}
                        buttonLabel={t(file ? 'changeCsv' : 'chooseCsv')}
                        fileName={file?.name ?? null}
                        id={`source-file-${source.id}`}
                        onFile={onFile}
                    />
                )}
            </Field>
            {isPayerNeeded && (
                <CounterpartNameSelect
                    label={t('payingFirm')}
                    onChange={onPayerChange}
                    value={payer}
                />
            )}
            {problem !== undefined && (
                <FieldError>{t(`problems.${problem}`)}</FieldError>
            )}
        </li>
    );
}

function UnreadImportNotice({
    onStart,
    unread: { runId, failedSources, skippedNoBank, startDate, unknownNames },
}: {
    readonly onStart: (startDate: string) => void;
    readonly unread: UnreadImport;
}) {
    const { format, t } = useText('accounting.runs.plan.unread');
    const api = useTRPC();
    const client = useQueryClient();
    const dismiss = useMutation(
        api.accounting.runs.dismissNotice.mutationOptions({
            onSuccess: () =>
                client.invalidateQueries(
                    api.accounting.runs.unread.pathFilter(),
                ),
        }),
    );
    const date = format.date(startDate);
    const reasons = [
        ...(unknownNames > 0
            ? [t('unknownNames', { count: unknownNames })]
            : []),
        ...(failedSources > 0
            ? [t('failedSources', { count: failedSources })]
            : []),
        ...(skippedNoBank > 0
            ? [t('skippedNoBank', { count: skippedNoBank })]
            : []),
    ];
    return (
        <StatusRow
            actions={
                <div className="flex flex-wrap gap-2">
                    <Button
                        disabled={dismiss.isPending}
                        onClick={() => dismiss.mutate({ id: runId })}
                        size="sm"
                        type="button"
                        variant="capsule"
                    >
                        {t('dismiss')}
                    </Button>
                    <Button
                        onClick={() => onStart(startDate)}
                        size="sm"
                        type="button"
                        variant="outline"
                    >
                        {t('startFrom', { date })}
                    </Button>
                    {dismiss.isError && (
                        <FieldError>{t('dismissFailed')}</FieldError>
                    )}
                </div>
            }
            detail={sentenceOf(format.conjunctionList(reasons))}
            title={t('title', { date })}
            tone={StatusTone.Warn}
        />
    );
}

function useRunStartDate(
    accountingCredentialId: string,
    isConnectionsLoading: boolean,
) {
    const api = useTRPC();
    const today = useToday();
    const latestDateQ = useQuery(
        api.accounting.mutations.latestDate.queryOptions(
            { credentialId: accountingCredentialId },
            { enabled: !!accountingCredentialId },
        ),
    );
    const unreadImportQ = useQuery(
        api.accounting.runs.unread.queryOptions(
            { credentialId: accountingCredentialId },
            { enabled: !!accountingCredentialId },
        ),
    );
    const [chosenStartDate, setChosenStartDate] = useState<null | string>(null);
    const latest = latestDateQ.data;
    const isUnknown = latestDateQ.isError && latest === undefined;
    const next =
        (latest ? dayAfter(latest) : undefined) ??
        (today && startOfYear(today));
    const lastDay = today && localIsoDate(today);
    const isAhead =
        next !== undefined && lastDay !== undefined && next > lastDay;
    const suggestedStartDate = isAhead ? lastDay : next;
    return {
        isResolving:
            isConnectionsLoading ||
            today === undefined ||
            (!!accountingCredentialId && latestDateQ.isPending),
        latestDateQuery: latestDateQ,
        setStartDate: setChosenStartDate,
        startDate:
            chosenStartDate ?? (isUnknown ? undefined : suggestedStartDate),
        unreadImportQuery: unreadImportQ,
    };
}
