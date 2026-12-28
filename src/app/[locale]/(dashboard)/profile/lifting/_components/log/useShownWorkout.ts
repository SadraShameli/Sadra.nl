import { useMemo, useState } from 'react';

import { useTRPC } from '~/trpc/react';
import { usePendingInputs } from '~/trpc/usePendingInputs';

import {
    type ActiveExercise,
    type ActiveWorkout,
    workoutWithChanges,
} from './pendingWorkout';

export function useShownWorkout(stored: ActiveWorkout | null | undefined) {
    const { set, workout } = useTRPC().lifting;
    const [picked, setPicked] = useState<readonly ActiveExercise[]>([]);
    const addedExercises = usePendingInputs(workout.addExercise);
    const addedSets = usePendingInputs(set.create);
    const deletedSets = usePendingInputs(set.delete);
    const discarded = usePendingInputs(workout.discard);
    const removedExercises = usePendingInputs(workout.removeExercise);
    const updatedSets = usePendingInputs(set.update);
    const shown = useMemo(() => {
        if (!stored || discarded.some(({ id }) => id === stored.id))
            return null;
        return workoutWithChanges(stored, {
            addedExercises: picked.filter((exercise) =>
                addedExercises.some(({ id }) => id === exercise.id),
            ),
            addedSets,
            deletedSets,
            removedExercises,
            updatedSets,
        });
    }, [
        addedExercises,
        addedSets,
        deletedSets,
        discarded,
        picked,
        removedExercises,
        stored,
        updatedSets,
    ]);
    return {
        isCompletingSet: updatedSets.some(
            ({ isCompleted }) => isCompleted === true,
        ),
        showPicked: (exercise: ActiveExercise) =>
            setPicked((current) => [...current, exercise]),
        workout: shown,
    };
}
