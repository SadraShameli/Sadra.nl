interface SavingNavigator extends Navigator {
    readonly connection?: { readonly saveData?: boolean };
}

export function isSavingData(): boolean {
    const { connection }: SavingNavigator = navigator;
    return connection?.saveData === true;
}
