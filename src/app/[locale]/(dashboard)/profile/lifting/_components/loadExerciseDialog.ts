export async function loadExerciseDialog() {
    const dialog = await import('./ExerciseDialog');
    return dialog.ExerciseDialog;
}
