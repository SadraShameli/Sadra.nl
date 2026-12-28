export function subscribeNever(): () => void {
    return unsubscribeNothing;
}

export function unsubscribeNothing(): void {
    return;
}
