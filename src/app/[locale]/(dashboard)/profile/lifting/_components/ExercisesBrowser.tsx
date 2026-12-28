'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { labelColumn } from '~/app/[locale]/(dashboard)/profile/lifting/_components/shared/labelColumn';
import { IntentLink } from '~/components/IntentLink';
import { ListLimitNote } from '~/components/ListLimitNote';
import { LoadNotice } from '~/components/LoadedContent';
import { LoadingStatus } from '~/components/LoadingStatus';
import {
    deleteRowAction,
    editRowAction,
    rowActionsColumn,
} from '~/components/RowActionsMenu';
import { Thing, THING_ICON } from '~/components/thingIcons';
import { ToolPanel } from '~/components/ToolPanel';
import { Badge } from '~/components/ui/badge';
import {
    DataTable,
    type DataTableColumn,
    DataTableFilterFunction,
} from '~/components/ui/data-table';
import { DataTableFacetSelect } from '~/components/ui/data-table-facet-select';
import {
    EmptyState,
    EmptyStateSize,
    NoMatchesState,
} from '~/components/ui/empty-state';
import { FilterToggle } from '~/components/ui/filter-toggle';
import { SkeletonText } from '~/components/ui/skeleton';
import { useLateWindow } from '~/components/useLateWindow';
import { useOnLeave } from '~/components/useOnLeave';
import { useText } from '~/lib/i18n/useText';
import { routes } from '~/lib/site/routes';
import { type RouterOutputs, useTRPC } from '~/trpc/react';
import { usePendingInputs } from '~/trpc/usePendingInputs';

import type { EditedExercise } from './ExerciseDialog';
import { INITIAL_EXERCISES } from './initialQueries';
import { loadExerciseDialog } from './loadExerciseDialog';

const SEARCH_DELAY_MS = 250;

const ExerciseColumn = {
    Equipment: 'equipment',
    Muscle: 'primaryMuscle',
    Name: 'name',
} as const;

export function ExercisesBrowser() {
    type Exercise = RouterOutputs['lifting']['exercise']['list'][number];
    const { format, t } = useText('lifting');
    const waitText = useTranslations('common.status');
    const api = useTRPC();
    const queryClient = useQueryClient();
    const [editing, setEditing] = useState<EditedExercise | null>(null);
    useOnLeave(() => setEditing(null));
    const ExerciseDialog = useLateWindow(
        loadExerciseDialog,
        editing !== null,
        () => setEditing(null),
    );
    const [isOnlyOwn, setIsOnlyOwn] = useState(false);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');

    useEffect(() => {
        const id = setTimeout(
            () => setDebouncedSearch(search),
            SEARCH_DELAY_MS,
        );
        return () => clearTimeout(id);
    }, [search]);

    const library = useQuery(
        api.lifting.exercise.list.queryOptions(INITIAL_EXERCISES),
    );
    const found = useQuery(
        api.lifting.exercise.list.queryOptions(
            { ...INITIAL_EXERCISES, search: debouncedSearch },
            { placeholderData: (previous) => previous },
        ),
    );
    const remove = useMutation(
        api.lifting.exercise.deleteCustom.mutationOptions({
            onError: (error) => toast.error(error.message),
            onSuccess: () => {
                toast.success(t('exercises.deleted'));
                return Promise.all([
                    queryClient.invalidateQueries(
                        api.lifting.exercise.list.pathFilter(),
                    ),
                    queryClient.invalidateQueries(
                        api.lifting.goal.list.pathFilter(),
                    ),
                ]);
            },
        }),
    );
    const removed = usePendingInputs(api.lifting.exercise.deleteCustom);

    const rows = useMemo(
        () =>
            (found.data ?? []).filter(
                (exercise) =>
                    (!isOnlyOwn || exercise.isCustom) &&
                    !removed.some(({ id }) => id === exercise.id),
            ),
        [found.data, isOnlyOwn, removed],
    );
    const hasOwn = library.data?.some(({ isCustom }) => isCustom) === true;

    const columns = useMemo<DataTableColumn<Exercise>[]>(
        () => [
            {
                ...labelColumn(format, (exercise: Exercise) => exercise.name),
                cell: ({ row: { original } }) => (
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <IntentLink
                                    className="font-medium text-foreground hover:underline"
                                    href={routes.lifting.exercise(
                                        original.slug,
                                    )}
                                >
                                    <bdi>{original.name}</bdi>
                                </IntentLink>
                                {original.isCustom && (
                                    <Badge>{t('shared.custom')}</Badge>
                                )}
                            </div>
                            <p className="m-0 hidden font-normal text-ink-muted table-cards:block">
                                {t(`labels.muscles.${original.primaryMuscle}`)}
                                {', '}
                                {t(`labels.equipment.${original.equipment}`)}
                            </p>
                        </div>
                        {!original.isCustom && (
                            <ChevronRight
                                aria-hidden
                                className="-mr-10 hidden size-4 shrink-0 text-ink-muted table-cards:block"
                            />
                        )}
                    </div>
                ),
                header: t('exercises.name'),
                id: ExerciseColumn.Name,
                meta: {
                    isRowHeader: true,
                    pending: () => (
                        <div className="flex flex-col gap-1">
                            <div>
                                <SkeletonText className="w-36" />
                            </div>
                            <div className="hidden table-cards:block">
                                <SkeletonText className="w-28" />
                            </div>
                        </div>
                    ),
                },
            },
            {
                ...labelColumn(format, (exercise: Exercise) =>
                    t(`labels.muscles.${exercise.primaryMuscle}`),
                ),
                filterFn: DataTableFilterFunction.Equals,
                header: t('exercises.muscle'),
                id: ExerciseColumn.Muscle,
                meta: { isHiddenInCards: true },
            },
            {
                ...labelColumn(format, (exercise: Exercise) =>
                    t(`labels.equipment.${exercise.equipment}`),
                ),
                filterFn: DataTableFilterFunction.Equals,
                header: t('exercises.equipment'),
                id: ExerciseColumn.Equipment,
                meta: { isHiddenInCards: true },
            },
            rowActionsColumn<Exercise>({
                actionsOf: ({ own, ...exercise }) =>
                    own === null
                        ? []
                        : [
                              editRowAction(() =>
                                  setEditing({ ...exercise, own }),
                              ),
                              deleteRowAction({
                                  description: t('exercises.deleteDescription'),
                                  onDelete: () =>
                                      remove.mutate({ id: exercise.id }),
                                  title: t('exercises.deleteTitle', {
                                      name: exercise.name,
                                  }),
                              }),
                          ],
                labelOf: (exercise) => exercise.name,
            }),
        ],
        [format, remove, t],
    );

    if (found.isError && found.data === undefined) {
        return <LoadNotice noun={t('exercises.noun')} query={found} />;
    }

    return (
        <ToolPanel title={t('exercises.library')}>
            <LoadNotice noun={t('exercises.noun')} query={found} />
            <LoadingStatus isWaiting={found.isPlaceholderData}>
                {waitText('loading')}
            </LoadingStatus>
            <DataTable<Exercise>
                columns={columns}
                data={rows}
                emptyState={
                    isOnlyOwn && !hasOwn ? (
                        <EmptyState
                            description={t('exercises.noOwnDescription')}
                            icon={THING_ICON[Thing.Exercise]}
                            size={EmptyStateSize.Compact}
                            title={t('exercises.noOwnTitle')}
                        />
                    ) : (
                        <NoMatchesState
                            icon={THING_ICON[Thing.Exercise]}
                            noun={t('exercises.noun')}
                        />
                    )
                }
                filterPlaceholder={t('exercises.search')}
                hasExternalFilters={isOnlyOwn}
                headerActions={(table) => (
                    <>
                        <DataTableFacetSelect
                            column={table.getColumn(ExerciseColumn.Muscle)}
                            label={t('exercises.muscle')}
                            placeholder={t('exercises.allMuscles')}
                        />
                        <DataTableFacetSelect
                            column={table.getColumn(ExerciseColumn.Equipment)}
                            label={t('exercises.equipment')}
                            placeholder={t('exercises.allEquipment')}
                        />
                        <FilterToggle
                            isPressed={isOnlyOwn}
                            label={t('exercises.customOnly')}
                            onPressedChange={setIsOnlyOwn}
                        />
                    </>
                )}
                initialSorting={[{ desc: false, id: ExerciseColumn.Name }]}
                isLoading={found.isPending}
                onResetFilters={() => setIsOnlyOwn(false)}
                rowId={(exercise) => exercise.id}
                search={{ onChange: setSearch, value: search }}
                tableClassName="md:[&_th:first-child]:w-2/5 md:[&_th:last-child]:w-20 md:[&_th:nth-child(2)]:w-1/4 md:[&_th:nth-child(3)]:w-1/4"
                totalRows={library.data?.length}
            />
            <ListLimitNote
                count={rows.length}
                hint={t('exercises.searchForOthers')}
                limit={INITIAL_EXERCISES.limit}
                noun="exercises"
            />
            {editing !== null && ExerciseDialog !== null && (
                <ExerciseDialog
                    exercise={editing}
                    onClose={() => setEditing(null)}
                />
            )}
        </ToolPanel>
    );
}
