export async function loadRuleFormDialog() {
    const dialog = await import('./RuleFormDialog');
    return dialog.RuleFormDialog;
}
