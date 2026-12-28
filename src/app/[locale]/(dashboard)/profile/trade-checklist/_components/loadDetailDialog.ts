export async function loadDetailDialog() {
    const dialog = await import('./journal/AssessmentDetailDialog');
    return dialog.AssessmentDetailDialog;
}
