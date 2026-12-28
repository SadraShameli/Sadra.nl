'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    useCallback,
    useEffect,
    useEffectEvent,
    useId,
    useState,
    useSyncExternalStore,
} from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { LoadingStatus } from '~/components/LoadingStatus';
import { PanelSubheading } from '~/components/PanelSubheading';
import { RetryFailedLoads } from '~/components/RetryFailedLoads';
import {
    deleteRowAction,
    RowActionKind,
    RowActionsMenu,
} from '~/components/RowActionsMenu';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { ConfirmDialog } from '~/components/ui/confirm-dialog';
import { EmptyState, EmptyStateSize } from '~/components/ui/empty-state';
import { Field, FieldError } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { Skeleton } from '~/components/ui/skeleton';
import { useSession } from '~/lib/auth/useSession';
import { errorMessage } from '~/lib/errorMessage';
import { useErrorText, useText } from '~/lib/i18n/useText';
import { formNameSchema } from '~/lib/schemas/formText';
import { MAX_SCENARIO_NAME_LENGTH } from '~/lib/schemas/propAccounts';
import { cn } from '~/lib/utilities';
import { zodResolver } from '~/lib/zodResolver';
import { useTRPC } from '~/trpc/react';
import { usePendingInputs } from '~/trpc/usePendingInputs';

import type { ScenarioImportOutcome } from './savedScenarioSync';
import {
    type AccountScenarioRecord,
    accountScenarioRecords,
    areScenariosOfAnother,
    clearAccountScenarios,
    importLocalScenarios,
    isScenarioImportDone,
    scenarioImportNotice,
    ScenarioImportRuns,
    ScenarioImportStatus,
    scenarioRemovalNotice,
    ScenarioStore,
    scenarioStoreFor,
    validateAccountScenario,
} from './savedScenarioSync';
import { isScenarioOf, type ScenarioTool } from './scenarioTool';
import {
    forgetScenarios,
    loadScenarios,
    persistScenarios,
    type SavedScenarioRecord,
} from './urlState';
import { useReadOnShow } from './useReadOnShow';

const savedScenarioFormSchema = z.object({
    name: formNameSchema(MAX_SCENARIO_NAME_LENGTH),
});

const NO_SCENARIOS: readonly SavedScenarioRecord[] = [];

const NO_NAMES: ReadonlySet<string> = new Set();

const SCENARIO_SKELETON_ROWS = ['first', 'second', 'third'] as const;

const scenarioImportRuns = new ScenarioImportRuns();

const subscribeToImportRuns = (listener: () => void) =>
    scenarioImportRuns.subscribe(listener);

interface ChangedScenarios {
    from: null | readonly SavedScenarioRecord[];
    scenarios: readonly SavedScenarioRecord[];
}

interface ClearAllButtonProperties {
    busy: boolean;
    confirmation: string;
    onClearAll: () => void;
}

interface ScenarioPanelProperties<TRecord extends SavedScenarioRecord> {
    busy: boolean;
    clearAllConfirmation: string;
    heading: string;
    loadError: null | string;
    note: null | string;
    onClearAll: () => void;
    onDelete: (record: TRecord) => void;
    onLoad: (record: TRecord) => void;
    onReplace: (record: TRecord) => void;
    onSave: (name: string) => Promise<null | string>;
    savingNames: ReadonlySet<string>;
    scenarios: null | readonly TRecord[];
}

interface ScenarioStoreErrorProperties {
    message: string;
    onRetry: () => void;
}

interface ScenarioStoreProperties {
    onLoad: (record: SavedScenarioRecord) => void;
    query: string;
    tool: ScenarioTool;
}

function AccountScenarios({
    onLoad,
    query,
    tool,
    userId,
}: ScenarioStoreProperties & { userId: string }) {
    const toolsText = useText('propTools');
    const { t } = toolsText;
    const api = useTRPC();
    const queryClient = useQueryClient();
    const listQuery = useQuery(
        api.propAccounts.scenario.list.queryOptions(),
    );
    const refresh = () =>
        queryClient.invalidateQueries(
            api.propAccounts.scenario.list.pathFilter(),
        );
    const atOnce = {
        onError: (error: { readonly message: string }) => {
            toast.error(error.message);
            void refresh();
        },
        onSuccess: refresh,
    };
    const { mutateAsync: saveScenario } = useMutation(
        api.propAccounts.scenario.save.mutationOptions(),
    );
    const { mutate: replaceScenario } = useMutation(
        api.propAccounts.scenario.save.mutationOptions(atOnce),
    );
    const { mutate: removeScenario } = useMutation(
        api.propAccounts.scenario.remove.mutationOptions(atOnce),
    );
    const { isPending: isImportingMany, mutateAsync: importScenarios } =
        useMutation(api.propAccounts.scenario.importMany.mutationOptions());
    const { isPending: isClearing, mutateAsync: removeAllScenarios } =
        useMutation(
            api.propAccounts.scenario.removeAll.mutationOptions({
                onSuccess: refresh,
            }),
        );
    const isImporting = useSyncExternalStore(
        subscribeToImportRuns,
        () => scenarioImportRuns.isRunning(userId),
        () => false,
    );
    const serverRows = listQuery.data;
    const hasOthersScenarios = useReadOnShow(
        useCallback(
            () => loadScenarios().length > 0 && areScenariosOfAnother(userId),
            [userId],
        ),
    );

    const reportImport = useEffectEvent((outcome: ScenarioImportOutcome) => {
        const notice = scenarioImportNotice(toolsText, outcome);
        if (notice === null) return;
        if (outcome.status === ScenarioImportStatus.Failed) {
            toast.error(notice);
        } else {
            toast.success(notice);
        }
    });
    const reportImportError = useEffectEvent((error: unknown) => {
        toast.error(
            t('savedScenarios.importError', { error: errorMessage(error) }),
        );
    });
    useEffect(() => {
        if (loadScenarios().length === 0 || areScenariosOfAnother(userId))
            return;
        const wasImported = isScenarioImportDone(userId);
        void scenarioImportRuns.run(userId, async () => {
            try {
                const server = await queryClient.query(
                    api.propAccounts.scenario.list.queryOptions(undefined, {
                        staleTime: 0,
                    }),
                );
                const outcome = await importLocalScenarios({
                    forgetCopied: forgetScenarios,
                    importMany: importScenarios,
                    local: loadScenarios(),
                    server,
                    userId,
                });
                if (wasImported && !hasNewsAfterFirstImport(outcome)) return;
                reportImport(outcome);
                await queryClient.invalidateQueries(
                    api.propAccounts.scenario.list.pathFilter(),
                );
            } catch (error) {
                if (!wasImported) reportImportError(error);
            }
        });
    }, [api, importScenarios, queryClient, userId]);

    const saving = usePendingInputs(api.propAccounts.scenario.save);
    const removing = usePendingInputs(api.propAccounts.scenario.remove);
    const storedRecords =
        serverRows === undefined
            ? null
            : accountScenarioRecords(serverRows, userId);
    const records =
        storedRecords
            ?.filter(
                (record) =>
                    !isClearing && !removing.some(({ id }) => id === record.id),
            )
            .map((record) => ({
                ...record,
                params:
                    saving.findLast(({ name }) => name === record.name)
                        ?.query ?? record.params,
            })) ?? null;
    const writeError = useErrorText();

    const handleSave = async (name: string) => {
        if (isTakenByOtherTool(records ?? [], name, tool)) {
            return t('savedScenarios.nameTaken');
        }
        const validation = validateAccountScenario(name, query);
        if (!validation.ok) return validation.error;
        try {
            await saveScenario(validation.scenario);
        } catch (error) {
            return errorMessage(error);
        }
        void refresh();
        return null;
    };

    const handleReplace = (record: AccountScenarioRecord) => {
        const validation = validateAccountScenario(record.name, query);
        if (!validation.ok) {
            toast.error(writeError(validation.error));
            return;
        }
        replaceScenario(validation.scenario);
    };

    const handleClearAll = async (
        records: readonly AccountScenarioRecord[],
    ) => {
        const outcome = await clearAccountScenarios(records.length, () =>
            removeAllScenarios(),
        );
        const notice = scenarioRemovalNotice(toolsText, outcome);
        if (notice === null) return;
        toast.error(notice);
        void refresh();
    };

    const scenarios =
        records?.filter((record) => isScenarioOf(record, tool)) ?? null;

    return (
        <ScenarioPanel
            busy={isImporting || isImportingMany || isClearing}
            clearAllConfirmation={t('savedScenarios.clearWarning')}
            heading={t('savedScenarios.accountHeading')}
            loadError={
                listQuery.isError
                    ? t(
                          listQuery.data === undefined
                              ? 'savedScenarios.loadFailed'
                              : 'savedScenarios.refreshFailed',
                          { error: listQuery.error.message },
                      )
                    : null
            }
            note={hasOthersScenarios ? t('savedScenarios.ofAnother') : null}
            onClearAll={() => void handleClearAll(records ?? [])}
            onDelete={({ id }) => removeScenario({ id })}
            onLoad={onLoad}
            onReplace={handleReplace}
            onSave={handleSave}
            savingNames={new Set(saving.map(({ name }) => name))}
            scenarios={scenarios}
        />
    );
}

function ClearAllButton({
    busy,
    confirmation,
    onClearAll,
}: ClearAllButtonProperties) {
    const t = useTranslations('propTools.savedScenarios');
    const button = (
        <Button
            className="self-start"
            disabled={busy}
            size="sm"
            type="button"
            variant="destructive"
        >
            {t('clearAll')}
        </Button>
    );
    return (
        <ConfirmDialog
            confirmLabel={t('clearAll')}
            description={confirmation}
            onConfirm={onClearAll}
            title={t('clearAllTitle')}
        >
            {button}
        </ConfirmDialog>
    );
}

function hasNewsAfterFirstImport(outcome: ScenarioImportOutcome): boolean {
    return (
        outcome.status === ScenarioImportStatus.Failed ||
        (outcome.status === ScenarioImportStatus.Imported &&
            outcome.imported > 0)
    );
}

function isSettledScenarioStore(store: ScenarioStore): boolean {
    return store === ScenarioStore.Account || store === ScenarioStore.Local;
}

function isTakenByOtherTool(
    records: readonly SavedScenarioRecord[],
    name: string,
    tool: ScenarioTool,
): boolean {
    return records.some(
        (record) => record.name === name && !isScenarioOf(record, tool),
    );
}

function LocalScenarios({ onLoad, query, tool }: ScenarioStoreProperties) {
    const t = useTranslations('propTools.savedScenarios');
    const stored = useReadOnShow(loadScenarios);
    const [changed, setChanged] = useState<ChangedScenarios | null>(null);
    const scenarios =
        changed !== null && changed.from === stored
            ? changed.scenarios
            : (stored ?? NO_SCENARIOS);

    const change = (next: SavedScenarioRecord[]) => {
        persistScenarios(next);
        setChanged({ from: stored, scenarios: next });
    };

    const handleSave = (name: string) => {
        if (isTakenByOtherTool(scenarios, name, tool)) {
            return Promise.resolve(t('nameTaken'));
        }
        const filtered = scenarios.filter((s) => s.name !== name);
        const next: SavedScenarioRecord[] = [
            ...filtered,
            { name, params: query, savedAt: Date.now() },
        ].toSorted((a, b) => b.savedAt - a.savedAt);
        change(next);
        return Promise.resolve(null);
    };

    const handleReplace = (record: SavedScenarioRecord) => {
        const next = scenarios.map((s) =>
            s.name === record.name
                ? { ...s, params: query, savedAt: Date.now() }
                : s,
        );
        change(next);
    };

    const handleDelete = (record: SavedScenarioRecord) => {
        change(scenarios.filter((s) => s.name !== record.name));
    };

    const handleClearAll = () => {
        change([]);
    };

    return (
        <ScenarioPanel
            busy={false}
            clearAllConfirmation={t('clearLocalWarning')}
            heading={t('localHeading')}
            loadError={null}
            note={null}
            onClearAll={handleClearAll}
            onDelete={handleDelete}
            onLoad={onLoad}
            onReplace={handleReplace}
            onSave={handleSave}
            savingNames={NO_NAMES}
            scenarios={scenarios.filter((record) => isScenarioOf(record, tool))}
        />
    );
}

function ScenarioPanel<TRecord extends SavedScenarioRecord>({
    busy,
    clearAllConfirmation,
    heading,
    loadError,
    note,
    onClearAll,
    onDelete,
    onLoad,
    onReplace,
    onSave,
    savingNames,
    scenarios,
}: ScenarioPanelProperties<TRecord>) {
    const t = useTranslations('propTools.savedScenarios');
    type SavedScenarioFormValues = z.infer<typeof savedScenarioFormSchema>;
    const form = useForm<SavedScenarioFormValues>({
        defaultValues: { name: '' },
        resolver: zodResolver(savedScenarioFormSchema),
    });
    const formId = useId();

    const handleSave = form.handleSubmit(async (values) => {
        const error = await onSave(values.name);
        if (error === null) {
            form.reset({ name: '' });
        } else {
            form.setError('name', { message: error });
        }
    });

    return (
        <div className="flex flex-col gap-3">
            <div className="text-sm font-semibold">{t('saveTitle')}</div>
            <form className="flex gap-2" noValidate onSubmit={handleSave}>
                <Controller
                    control={form.control}
                    name="name"
                    render={({ field, fieldState }) => (
                        <Field
                            className="flex-1"
                            data-invalid={fieldState.invalid}
                        >
                            <Input
                                aria-invalid={fieldState.invalid}
                                id={`${formId}-name`}
                                placeholder={t('name')}
                                type="text"
                                {...field}
                            />
                            <FieldError errors={[fieldState.error]} />
                        </Field>
                    )}
                />
                <Button
                    disabled={busy || form.formState.isSubmitting}
                    type="submit"
                >
                    {t('save')}
                </Button>
            </form>

            <div className="flex flex-col gap-2 border-t border-line pt-3">
                <PanelSubheading>{heading}</PanelSubheading>
                {note !== null && (
                    <p className="m-0 text-sm text-ink-muted">{note}</p>
                )}
                {loadError === null ? null : (
                    <Alert variant="destructive">
                        <AlertDescription>{loadError}</AlertDescription>
                        <RetryFailedLoads className="mt-2" />
                    </Alert>
                )}
                {scenarios === null ? (
                    loadError === null && <ScenarioStoreLoading />
                ) : scenarios.length === 0 ? (
                    <EmptyState
                        icon={Bookmark}
                        size={EmptyStateSize.Compact}
                        title={t('empty')}
                    />
                ) : (
                    <ul
                        className={cn(
                            'app-prop-calculator__saved-scenarios-list',
                            'flex flex-col gap-1',
                        )}
                    >
                        {scenarios.map((s) => (
                            <li
                                className={cn(
                                    'app-prop-calculator__saved-scenario-item',
                                    '-mx-2 flex items-center justify-between gap-2 rounded-md px-2 py-1 hover:bg-accent',
                                )}
                                key={s.name}
                            >
                                <Button
                                    className="min-w-0 flex-1 justify-start px-0 text-left font-normal wrap-anywhere whitespace-normal hover:bg-transparent has-[>svg]:px-0"
                                    onClick={() => onLoad(s)}
                                    size="sm"
                                    type="button"
                                    variant="ghost"
                                >
                                    <bdi>{s.name}</bdi>
                                </Button>
                                <RowActionsMenu
                                    actions={[
                                        {
                                            confirm: {
                                                confirmLabel:
                                                    t('replaceConfirm'),
                                                description:
                                                    t('replaceDescription'),
                                                title: t('replaceTitle', {
                                                    name: s.name,
                                                }),
                                            },
                                            icon: RotateCcw,
                                            kind: RowActionKind.Select,
                                            label: t('replace'),
                                            onSelect: () => onReplace(s),
                                        },
                                        deleteRowAction({
                                            description: t('deleteDescription'),
                                            onDelete: () => onDelete(s),
                                            title: t('deleteTitle', {
                                                name: s.name,
                                            }),
                                        }),
                                    ]}
                                    isPending={busy || savingNames.has(s.name)}
                                    label={s.name}
                                />
                            </li>
                        ))}
                    </ul>
                )}
                {scenarios !== null && scenarios.length > 0 && (
                    <ClearAllButton
                        busy={busy}
                        confirmation={clearAllConfirmation}
                        onClearAll={onClearAll}
                    />
                )}
            </div>
        </div>
    );
}

function ScenarioStoreError({
    message,
    onRetry,
}: ScenarioStoreErrorProperties) {
    const t = useTranslations('common.actions');
    return (
        <div className="flex flex-col items-start gap-2">
            <Alert variant="destructive">
                <AlertDescription>{message}</AlertDescription>
            </Alert>
            <Button onClick={onRetry} size="sm" type="button" variant="outline">
                {t('tryAgain')}
            </Button>
        </div>
    );
}

function ScenarioStoreLoading() {
    const t = useTranslations('propTools.savedScenarios');
    return (
        <>
            <LoadingStatus>{t('loading')}</LoadingStatus>
            <div aria-busy="true" className="flex flex-col gap-2">
                {SCENARIO_SKELETON_ROWS.map((row) => (
                    <Skeleton className="h-8 w-full" key={row} />
                ))}
            </div>
        </>
    );
}

export function ScenarioStores({
    onLoad,
    query,
    tool,
}: ScenarioStoreProperties) {
    const t = useTranslations('propTools.savedScenarios');
    const session = useSession();
    const userId = session.data?.user.id ?? null;
    const store = scenarioStoreFor({
        hasError: session.error !== null,
        isPending: session.isPending,
        userId,
    });
    const [settledStore, setSettledStore] = useState<null | ScenarioStore>(
        null,
    );
    if (store !== settledStore && isSettledScenarioStore(store)) {
        setSettledStore(store);
    }
    switch (visibleScenarioStore(store, settledStore)) {
        case ScenarioStore.Account: {
            return userId === null ? null : (
                <AccountScenarios
                    onLoad={onLoad}
                    query={query}
                    tool={tool}
                    userId={userId}
                />
            );
        }
        case ScenarioStore.Local: {
            return <LocalScenarios onLoad={onLoad} query={query} tool={tool} />;
        }
        case ScenarioStore.Pending: {
            return <ScenarioStoreLoading />;
        }
        case ScenarioStore.Unavailable: {
            return (
                <ScenarioStoreError
                    message={t('signInUnknown')}
                    onRetry={() => void session.refetch()}
                />
            );
        }
    }
}

function visibleScenarioStore(
    store: ScenarioStore,
    settledStore: null | ScenarioStore,
): ScenarioStore {
    return settledStore === ScenarioStore.Local &&
        !isSettledScenarioStore(store)
        ? ScenarioStore.Local
        : store;
}
