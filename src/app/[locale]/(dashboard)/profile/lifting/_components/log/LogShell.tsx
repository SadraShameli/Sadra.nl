'use client';

import {
    useIsMutating,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { Flag } from 'lucide-react';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';

import { PENDING_WORKOUT } from '~/app/[locale]/(dashboard)/profile/lifting/_components/pendingRecords';
import { StartWorkoutButton } from '~/app/[locale]/(dashboard)/profile/lifting/_components/StartWorkoutButton';
import { useTrainingRefresh } from '~/app/[locale]/(dashboard)/profile/lifting/_components/useTrainingRefresh';
import { LoadNotice } from '~/components/LoadedContent';
import { PendingPage, useIsPagePending } from '~/components/PendingPage';
import { Thing, THING_ICON } from '~/components/thingIcons';
import { Button } from '~/components/ui/button';
import { ConfirmDialog, ConfirmTone } from '~/components/ui/confirm-dialog';
import { EmptyStatePanel } from '~/components/ui/empty-state';
import { SkeletonText } from '~/components/ui/skeleton';
import { useDisplayDateTime } from '~/components/useDisplayDateTime';
import { useWarnBeforeUnload } from '~/components/useWarnBeforeUnload';
import { useRouter } from '~/lib/i18n/navigation';
import { useText } from '~/lib/i18n/useText';
import { DurationFormat } from '~/lib/lifting/format';
import { workoutName } from '~/lib/lifting/workout-name';
import { routes } from '~/lib/site/routes';
import { type RouterOutputs, useTRPC } from '~/trpc/react';

import { AddExerciseSheet } from './AddExerciseSheet';
import { ExerciseCard } from './ExerciseCard';
import type { ActiveWorkout } from './pendingWorkout';
import { type Rest, RestTimer } from './RestTimer';
import { useShownWorkout } from './useShownWorkout';
import { WORKOUT_LOG_SCOPE } from './workoutLogScope';

type Settings = RouterOutputs['lifting']['settings']['get'];

const NO_SETS: ReadonlySet<string> = new Set();

const MS_PER_SECOND = 1000;
const FORGOTTEN_AFTER_MS = 4 * 60 * 60 * MS_PER_SECOND;

export function LogShell({
    initialSettings,
}: {
    readonly initialSettings: Settings;
}) {
    const { t } = useText('lifting');
    const isPagePending = useIsPagePending();
    const api = useTRPC();
    const queryClient = useQueryClient();
    const activeWorkout = useQuery(
        api.lifting.workout.getActive.queryOptions(),
    );
    const addExercise = useMutation(
        api.lifting.workout.addExercise.mutationOptions({
            onError: (error) => toast.error(error.message),
            onSuccess: () =>
                queryClient.invalidateQueries(
                    api.lifting.workout.getActive.pathFilter(),
                ),
            scope: WORKOUT_LOG_SCOPE,
        }),
    );
    const shown = useShownWorkout(activeWorkout.data);
    const unsentCount = useIsMutating({
        predicate: ({ options }) => options.scope?.id === WORKOUT_LOG_SCOPE.id,
    });
    useWarnBeforeUnload(unsentCount > 0);
    const [rest, setRest] = useState<null | Rest>(null);
    const closeRest = useCallback(() => setRest(null), []);
    const startRest = (seconds: number) => {
        const started = { seconds, startedAt: Date.now() };
        setRest(started);
        return () =>
            setRest((current) => (current === started ? rest : current));
    };
    const [unsavedSets, setUnsavedSets] = useState(NO_SETS);
    const markUnsaved = useCallback((setId: string, isUnsaved: boolean) => {
        setUnsavedSets((current) => {
            if (current.has(setId) === isUnsaved) return current;
            const next = new Set(current);
            if (isUnsaved) next.add(setId);
            else next.delete(setId);
            return next;
        });
    }, []);

    const isWorkoutUnknown =
        activeWorkout.isPending ||
        (activeWorkout.data === null && activeWorkout.isFetching);
    if (!isPagePending && isWorkoutUnknown) {
        return (
            <PendingPage>
                <LogShell initialSettings={initialSettings} />
            </PendingPage>
        );
    }

    const workout = isPagePending ? PENDING_WORKOUT : shown.workout;

    if (!workout && activeWorkout.isError) {
        return (
            <LoadNotice noun={t('nouns.activeWorkout')} query={activeWorkout} />
        );
    }

    if (!workout) {
        return (
            <EmptyStatePanel
                action={<StartWorkoutButton isOnLog />}
                description={t('log.emptyDescription')}
                icon={THING_ICON[Thing.Workout]}
                title={t('log.emptyTitle')}
            />
        );
    }

    const exercisePicker = (
        <AddExerciseSheet
            onAdd={(exercise) => {
                const id = crypto.randomUUID();
                shown.showPicked({ exercise, id, sets: [] });
                addExercise.mutate({
                    exerciseId: exercise.id,
                    id,
                    workoutId: workout.id,
                });
            }}
        />
    );

    return (
        <div className="flex flex-col gap-6 pb-24 [--bars-above:8rem] [--bars-below:6rem] lg:[--bars-above:4.5rem]">
            <LoadNotice noun={t('nouns.activeWorkout')} query={activeWorkout} />
            <WorkoutBar
                isCompletingSet={shown.isCompletingSet}
                unsavedCount={unsavedSets.size}
                workout={workout}
            />
            {workout.exercises.length === 0 ? (
                <EmptyStatePanel
                    action={exercisePicker}
                    description={t('log.exercisesEmptyDescription')}
                    icon={THING_ICON[Thing.Exercise]}
                    title={t('log.exercisesEmptyTitle')}
                />
            ) : (
                <>
                    <ul className="flex flex-col gap-6">
                        {workout.exercises.map((workoutExercise) => (
                            <li key={workoutExercise.id}>
                                <ExerciseCard
                                    availablePlatesKg={
                                        initialSettings.availablePlatesKg
                                    }
                                    barWeightKg={initialSettings.barWeightKg}
                                    defaultRestSeconds={
                                        initialSettings.defaultRestSeconds
                                    }
                                    onRequestRest={startRest}
                                    onUnsavedChange={markUnsaved}
                                    unitDistance={initialSettings.unitDistance}
                                    unitWeight={initialSettings.unitWeight}
                                    workoutExercise={workoutExercise}
                                />
                            </li>
                        ))}
                    </ul>
                    <div className="flex flex-col md:items-start">
                        {exercisePicker}
                    </div>
                </>
            )}
            {rest !== null && rest.seconds > 0 && (
                <RestTimer
                    key={rest.startedAt}
                    onClose={closeRest}
                    rest={rest}
                />
            )}
        </div>
    );
}

function FinishButton({
    forgottenFor,
    isCompletingSet,
    unsavedCount,
    workout,
}: {
    readonly forgottenFor: null | string;
    readonly isCompletingSet: boolean;
    readonly unsavedCount: number;
    readonly workout: ActiveWorkout;
}) {
    const { t } = useText('lifting');
    const formatDateTime = useDisplayDateTime();
    const api = useTRPC();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { refreshSets, refreshWorkouts } = useTrainingRefresh();
    const [isAsking, setIsAsking] = useState(false);
    const finish = useMutation(
        api.lifting.workout.end.mutationOptions({
            onError: (error) => toast.error(error.message),
            onSuccess: () => {
                router.push(routes.lifting.history);
                return refreshSets();
            },
            scope: WORKOUT_LOG_SCOPE,
        }),
    );
    const discard = useMutation(
        api.lifting.workout.discard.mutationOptions({
            onError: (error) => {
                toast.error(error.message);
                void queryClient.invalidateQueries(
                    api.lifting.workout.getActive.pathFilter(),
                );
            },
            onSuccess: () => {
                toast.success(t('shared.workoutDeleted'));
                return refreshWorkouts();
            },
            scope: WORKOUT_LOG_SCOPE,
        }),
    );
    const name = workoutName({ t }, workout);
    const sets = workout.exercises.flatMap((exercise) => exercise.sets);
    if (sets.length === 0) {
        return (
            <ConfirmDialog
                cancelLabel={t('log.keepWorkout')}
                confirmLabel={t('shared.delete')}
                description={t('log.discardDescription')}
                onConfirm={() => discard.mutate({ id: workout.id })}
                title={t('log.discardTitle', { name })}
            >
                <Button type="button">
                    <Flag />
                    {t('log.finish')}
                </Button>
            </ConfirmDialog>
        );
    }
    const openSets = sets.filter(({ completedAt }) => completedAt === null);
    const lastSetAt =
        forgottenFor === null || isCompletingSet
            ? undefined
            : lastCompletedAt(sets);
    const end = () => finish.mutate({ endedAt: lastSetAt, id: workout.id });
    return (
        <>
            <Button
                disabled={finish.isPending}
                onClick={() => {
                    if (
                        lastSetAt !== undefined ||
                        openSets.length > 0 ||
                        unsavedCount > 0
                    )
                        setIsAsking(true);
                    else end();
                }}
                type="button"
            >
                <Flag />
                {t(finish.isPending ? 'log.finishing' : 'log.finish')}
            </Button>
            <ConfirmDialog
                confirmLabel={t('log.finishWorkout')}
                description={[
                    openSets.length > 0 &&
                        t('log.finishOpenSets', { count: openSets.length }),
                    unsavedCount > 0 &&
                        t('log.finishUnsavedSets', { count: unsavedCount }),
                    lastSetAt !== undefined &&
                        t('log.finishAtLastSet', {
                            date: formatDateTime(lastSetAt),
                        }),
                    forgottenFor !== null &&
                        lastSetAt === undefined &&
                        t('log.finishNow', { duration: forgottenFor }),
                ]
                    .filter(Boolean)
                    .join(' ')}
                isPending={finish.isPending}
                onConfirm={end}
                onOpenChange={setIsAsking}
                open={isAsking}
                title={t('log.finishTitle', { name })}
                tone={ConfirmTone.Default}
            />
        </>
    );
}

function lastCompletedAt(
    sets: readonly { readonly completedAt: Date | null }[],
): Date | undefined {
    const times = sets.flatMap(({ completedAt }) =>
        completedAt === null ? [] : [completedAt.getTime()],
    );
    return times.length === 0 ? undefined : new Date(Math.max(...times));
}

function subscribeToSeconds(onTick: () => void): () => void {
    onTick();
    const tick = setInterval(onTick, MS_PER_SECOND);
    return () => clearInterval(tick);
}

function unknownOnServer(): undefined {
    return;
}

function WorkoutBar({
    isCompletingSet,
    unsavedCount,
    workout,
}: {
    readonly isCompletingSet: boolean;
    readonly unsavedCount: number;
    readonly workout: ActiveWorkout;
}) {
    const { format, t } = useText('lifting');
    const isPending = useIsPagePending();
    const formatDateTime = useDisplayDateTime();
    const startedAt = workout.startedAt.getTime();
    const elapsedSeconds = useSyncExternalStore(
        subscribeToSeconds,
        () =>
            isPending
                ? undefined
                : Math.round((Date.now() - startedAt) / MS_PER_SECOND),
        unknownOnServer,
    );
    const now =
        elapsedSeconds === undefined
            ? undefined
            : startedAt + elapsedSeconds * MS_PER_SECOND;
    const isForgotten =
        now !== undefined && now - startedAt > FORGOTTEN_AFTER_MS;
    return (
        <div
            className="sticky top-14 z-10 -mx-4 flex items-center justify-between gap-4 border-y border-line bg-ground px-4 py-3 [--bars-above:3.5rem] lg:-top-6 lg:-mx-6 lg:px-6 lg:[--bars-above:0px]"
            data-slot="workout-bar"
        >
            <div className="flex min-w-0 flex-col gap-0.5">
                <p className="m-0 truncate font-semibold">
                    {isPending ? (
                        <SkeletonText className="w-24" />
                    ) : (
                        workoutName({ t }, workout)
                    )}
                </p>
                <p className="m-0 text-sm text-muted-foreground tabular-nums">
                    {now === undefined ? (
                        <SkeletonText className="w-28" />
                    ) : isForgotten ? (
                        t('log.openSince', {
                            date: formatDateTime(workout.startedAt),
                        })
                    ) : (
                        DurationFormat.elapsedSince(format, startedAt, now)
                    )}
                </p>
            </div>
            <FinishButton
                forgottenFor={
                    isForgotten
                        ? DurationFormat.elapsedSince(format, startedAt, now)
                        : null
                }
                isCompletingSet={isCompletingSet}
                unsavedCount={unsavedCount}
                workout={workout}
            />
        </div>
    );
}
