export async function loadRoutineDialog() {
    const dialog = await import('./RoutineDialog');
    return dialog.RoutineDialog;
}
