export async function loadCommandPalette() {
    const dialog = await import('./DashboardCommandPalette');
    return dialog.DashboardCommandPalette;
}

export async function loadMenuDialog() {
    const dialog = await import('./DashboardMenuDialog');
    return dialog.DashboardMenuDialog;
}

export function prepareDialog(load: () => Promise<unknown>): void {
    void Promise.allSettled([load()]);
}
